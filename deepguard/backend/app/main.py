"""
DeepGuard — Complete Forensic Media Analysis Backend
=====================================================
FastAPI synchronous backend that analyzes facial behavior
(MediaPipe FaceLandmarker 478 landmarks) and audio signals
(librosa) to produce structured, explainable deepfake reports.

NO Celery · NO Redis · NO PostgreSQL · NO model training
Runs on a normal laptop.
"""

import os
import io
import uuid
import shutil
import base64
from typing import List, Dict, Any, Optional
from datetime import datetime

import cv2
import numpy as np
import librosa

from fastapi import FastAPI, File, UploadFile, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

# ReportLab for PDF generation
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch, mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)

# MediaPipe Tasks API (0.10.30+)
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import (
    FaceLandmarker,
    FaceLandmarkerOptions,
    RunningMode,
)

# MoviePy for audio extraction
try:
    try:
        from moviepy.editor import VideoFileClip  # type: ignore
    except ImportError:
        from moviepy import VideoFileClip  # type: ignore
    HAS_MOVIEPY = True
except ImportError:
    HAS_MOVIEPY = False

# Matplotlib for waveform rendering
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt


# ══════════════════════════════════════════════
# APP INITIALIZATION
# ══════════════════════════════════════════════
app = FastAPI(
    title="DeepGuard Forensic API",
    description="Multi-Modal Deepfake Detection — Forensic Prototype",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TEMP_DIR = "temp"
OUTPUTS_DIR = "outputs"
HEATMAP_DIR = os.path.join(OUTPUTS_DIR, "heatmaps")
os.makedirs(TEMP_DIR, exist_ok=True)
os.makedirs(HEATMAP_DIR, exist_ok=True)

# Mount static files to serve heatmaps
app.mount("/outputs", StaticFiles(directory=OUTPUTS_DIR), name="outputs")

# Path to the FaceLandmarker model file
MODEL_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "face_landmarker.task")


# ══════════════════════════════════════════════
# LANDMARK INDICES (MediaPipe FaceLandmarker)
# ══════════════════════════════════════════════
LEFT_EYE = [362, 385, 387, 263, 373, 380]
RIGHT_EYE = [33, 160, 158, 133, 153, 144]
MOUTH_TOP = 13
MOUTH_BOTTOM = 14
MOUTH_LEFT = 61
MOUTH_RIGHT = 291
NOSE_TIP = 1
FOREHEAD = 10
CHIN = 152


# ══════════════════════════════════════════════
# HELPER: Eye Aspect Ratio (EAR)
# ══════════════════════════════════════════════
def compute_ear(landmarks, eye_indices, w: int, h: int) -> float:
    """
    EAR = (|p2-p6| + |p3-p5|) / (2 * |p1-p4|)
    Natural blinking produces variation in EAR across frames.
    """
    def pt(idx):
        lm = landmarks[idx]
        return np.array([lm.x * w, lm.y * h])

    p1, p2, p3, p4, p5, p6 = [pt(i) for i in eye_indices]
    vertical_1 = np.linalg.norm(p2 - p6)
    vertical_2 = np.linalg.norm(p3 - p5)
    horizontal = np.linalg.norm(p1 - p4)

    if horizontal == 0:
        return 0.0
    return float((vertical_1 + vertical_2) / (2.0 * horizontal))


# ══════════════════════════════════════════════
# HELPER: Mouth Opening Ratio
# ══════════════════════════════════════════════
def compute_mouth_ratio(landmarks, w: int, h: int) -> float:
    """Vertical opening / horizontal width of the mouth."""
    def pt(idx):
        lm = landmarks[idx]
        return np.array([lm.x * w, lm.y * h])

    top = pt(MOUTH_TOP)
    bottom = pt(MOUTH_BOTTOM)
    left = pt(MOUTH_LEFT)
    right = pt(MOUTH_RIGHT)

    vertical = np.linalg.norm(top - bottom)
    horizontal = np.linalg.norm(left - right)

    if horizontal == 0:
        return 0.0
    return float(vertical / horizontal)


# ══════════════════════════════════════════════
# HELPER: Face Center Position
# ══════════════════════════════════════════════
def compute_face_center(landmarks, w: int, h: int) -> np.ndarray:
    """Average of nose tip, forehead, and chin."""
    pts = []
    for idx in [NOSE_TIP, FOREHEAD, CHIN]:
        lm = landmarks[idx]
        pts.append([lm.x * w, lm.y * h])
    return np.mean(pts, axis=0)


# ══════════════════════════════════════════════
# HEATMAP OVERLAY GENERATOR
# ══════════════════════════════════════════════
# MediaPipe landmark index ranges for face regions
_LEFT_EYE_REGION = [362, 385, 387, 263, 373, 380, 381, 382, 384, 386, 388, 390, 466, 249, 263]
_RIGHT_EYE_REGION = [33, 160, 158, 133, 153, 144, 145, 146, 155, 157, 159, 161, 246, 7, 163]
_MOUTH_REGION = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78, 191, 80, 81, 82]
_FOREHEAD_REGION = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]


def generate_heatmap(
    frame: np.ndarray,
    landmarks,
    anomaly_scores: Dict[str, float],
) -> Optional[str]:
    """
    Generate a heatmap overlay on the frame highlighting anomaly regions.
    Saves to outputs/heatmaps/ and returns the relative path.
    """
    try:
        h, w = frame.shape[:2]
        # STEP 3: CREATE HEAT LAYER (single channel for colormap)
        heat_intensity = np.zeros((h, w), dtype=np.uint8)

        # STEP 2: REGION MAPPING
        eye_indices = _LEFT_EYE_REGION + _RIGHT_EYE_REGION
        mouth_indices = _MOUTH_REGION
        face_indices = _FOREHEAD_REGION

        # Map scores to intensity (0-255)
        eye_val = int(min(anomaly_scores.get("eye", 0) * 2.55, 255))
        mouth_val = int(min(anomaly_scores.get("mouth", 0) * 2.55, 255))
        face_val = int(min(anomaly_scores.get("face", 0) * 2.55, 255))

        def _draw_region(indices, intensity):
            """Draw filled circles on heat layer for given landmark indices."""
            radius = max(int(min(w, h) * 0.04), 8)
            for idx in indices:
                if idx < len(landmarks):
                    cx = int(landmarks[idx].x * w)
                    cy = int(landmarks[idx].y * h)
                    cv2.circle(heat_intensity, (cx, cy), radius, int(intensity), -1)

        _draw_region(eye_indices, eye_val)
        _draw_region(mouth_indices, mouth_val)
        _draw_region(face_indices, face_val)

        # Smooth the heatmap
        heat_intensity = cv2.GaussianBlur(heat_intensity, (75, 75), 0)

        # STEP 4: COLOR MAPPING
        # Apply JET colormap (blue→green→yellow→red)
        heatmap_color = cv2.applyColorMap(heat_intensity, cv2.COLORMAP_JET)

        # STEP 5: OVERLAY
        # Blend heatmap with original frame
        overlay = cv2.addWeighted(frame, 0.7, heatmap_color, 0.3, 0)

        # STEP 6: SAVE OUTPUT
        filename = f"heatmap_{uuid.uuid4().hex[:8]}.png"
        filepath = os.path.join(HEATMAP_DIR, filename)
        cv2.imwrite(filepath, overlay)

        return f"outputs/heatmaps/{filename}"
    except Exception as e:
        print(f"Heatmap generation failed: {e}")
        return None


# ══════════════════════════════════════════════
# STEP 2: VIDEO ANALYSIS FUNCTION
# ══════════════════════════════════════════════
def analyze_video(video_path: str) -> Dict[str, Any]:
    """
    Analyzes facial behavior across up to 100 frames using
    MediaPipe FaceLandmarker (Tasks API).
    Computes face stability, EAR blink detection, mouth movement.
    Returns annotated sample frames as base64.
    """
    cap = cv2.VideoCapture(video_path)

    if not cap.isOpened():
        return _default_video("Video file could not be opened")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    # Limit to 100 frames, evenly sampled
    max_sample = min(total_frames, 100)
    if total_frames <= 100:
        sample_indices = list(range(total_frames))
    else:
        sample_indices = np.linspace(0, total_frames - 1, max_sample, dtype=int).tolist()

    # Initialize FaceLandmarker (Tasks API)
    options = FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=MODEL_PATH),
        running_mode=RunningMode.IMAGE,
        num_faces=1,
        min_face_detection_confidence=0.5,
        min_face_presence_confidence=0.5,
        min_tracking_confidence=0.5,
        output_face_blendshapes=False,
        output_facial_transformation_matrixes=False,
    )
    landmarker = FaceLandmarker.create_from_options(options)

    # Data collectors
    ear_values: List[float] = []
    mouth_values: List[float] = []
    center_positions: List[np.ndarray] = []
    sample_frames_b64: List[str] = []
    heatmap_candidates: List[tuple] = []  # (idx, frame, landmarks, ear, mouth_r)
    frames_with_face = 0

    for idx in sample_indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if not ret:
            continue

        h, w = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

        # Convert to MediaPipe Image
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        result = landmarker.detect(mp_image)

        # If no face detected → skip frame
        if not result.face_landmarks:
            continue

        lm = result.face_landmarks[0]
        frames_with_face += 1

        # Compute per-frame metrics
        ear_l = compute_ear(lm, LEFT_EYE, w, h)
        ear_r = compute_ear(lm, RIGHT_EYE, w, h)
        avg_ear = (ear_l + ear_r) / 2.0
        mouth_r = compute_mouth_ratio(lm, w, h)
        center = compute_face_center(lm, w, h)

        ear_values.append(avg_ear)
        mouth_values.append(mouth_r)
        center_positions.append(center)

        # Store candidates for heatmap generation (every Nth frame)
        heatmap_interval = max(len(sample_indices) // 6, 1)
        if idx % heatmap_interval == 0 and len(heatmap_candidates) < 6:
            heatmap_candidates.append((idx, frame.copy(), lm, avg_ear, mouth_r))

        # Capture up to 3 annotated sample frames
        snapshot_interval = max(len(sample_indices) // 4, 1)
        if len(sample_frames_b64) < 3 and idx % snapshot_interval == 0:
            annotated = frame.copy()

            # Draw all landmarks in green
            for point in lm:
                cx, cy = int(point.x * w), int(point.y * h)
                cv2.circle(annotated, (cx, cy), 1, (0, 255, 0), -1)

            # Draw eye contours in red
            for eye_ids in [LEFT_EYE, RIGHT_EYE]:
                pts = np.array(
                    [[int(lm[i].x * w), int(lm[i].y * h)] for i in eye_ids],
                    dtype=np.int32,
                )
                cv2.polylines(annotated, [pts], True, (0, 0, 255), 1)

            # Draw mouth key points in blue
            for mi in [MOUTH_TOP, MOUTH_BOTTOM, MOUTH_LEFT, MOUTH_RIGHT]:
                cx, cy = int(lm[mi].x * w), int(lm[mi].y * h)
                cv2.circle(annotated, (cx, cy), 4, (255, 0, 0), -1)

            # Overlay text
            cv2.putText(
                annotated,
                f"Frame #{idx}  EAR={avg_ear:.3f}  Mouth={mouth_r:.3f}",
                (10, 28),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (0, 200, 255),
                1,
            )

            _, buf = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 70])
            sample_frames_b64.append(base64.b64encode(buf.tobytes()).decode("utf-8"))

    cap.release()
    landmarker.close()

    frames_analyzed = len(sample_indices)

    # If too few faces detected, return defaults
    if frames_with_face < 3:
        return _default_video("Insufficient face detections", frames_analyzed, sample_frames_b64)

    # ─── A. FACE STABILITY SCORE ───
    centers = np.array(center_positions)
    movement = np.diff(centers, axis=0)
    movement_magnitudes = np.linalg.norm(movement, axis=1)
    movement_variance = float(np.var(movement_magnitudes))

    # Low movement = stable = HIGH score
    face_stability = float(np.clip(100 - movement_variance * 5, 0, 100))

    # ─── B. EYE MOVEMENT SCORE (EAR variation) ───
    ear_std = float(np.std(ear_values))

    if ear_std < 0.005:
        eye_movement = 15.0     # No blinking → very suspicious
    elif ear_std < 0.015:
        eye_movement = 40.0     # Reduced blinking
    elif ear_std < 0.06:
        eye_movement = 85.0     # Normal blinking range
    else:
        eye_movement = 60.0     # Erratic → possibly manipulated

    # ─── C. MOUTH MOVEMENT SCORE ───
    mouth_std = float(np.std(mouth_values))

    if mouth_std < 0.01:
        mouth_movement = 20.0   # Static mouth → suspicious
    elif mouth_std < 0.03:
        mouth_movement = 50.0   # Low variation
    elif mouth_std < 0.1:
        mouth_movement = 85.0   # Natural speech range
    else:
        mouth_movement = 65.0   # Overly erratic

    # ─── COMPOSITE VIDEO SCORE ───
    video_score = round(
        face_stability * 0.3 + eye_movement * 0.3 + mouth_movement * 0.4,
        1,
    )

    # Labels for frontend
    face_consistency = (
        "Stable" if face_stability > 70
        else "Moderate" if face_stability > 40
        else "Unstable"
    )
    distortion_level = (
        "Low" if face_stability > 70
        else "Medium" if face_stability > 40
        else "High"
    )

    # ─── HEATMAP GENERATION ───
    heatmap_frames: List[str] = []
    # Anomaly scores are inverted: low metric = high anomaly
    anomaly_eye = max(0, 100 - eye_movement)
    anomaly_mouth = max(0, 100 - mouth_movement)
    anomaly_face = max(0, 100 - face_stability)

    for (fidx, hframe, hlm, hear, hmouth) in heatmap_candidates:
        # Per-frame anomaly modulation
        per_frame_scores = {
            "eye": anomaly_eye,
            "mouth": anomaly_mouth,
            "face": anomaly_face,
        }
        # Step 6: Return file paths
        hm_path = generate_heatmap(hframe, hlm, per_frame_scores)
        if hm_path:
            heatmap_frames.append(hm_path)
        if len(heatmap_frames) >= 3:
            break

    return {
        "face_stability": round(face_stability, 1),
        "eye_movement": round(eye_movement, 1),
        "mouth_movement": round(mouth_movement, 1),
        "video_score": video_score,
        "frames_analyzed": frames_analyzed,
        "frames_with_face": frames_with_face,
        "face_consistency": face_consistency,
        "distortion_level": distortion_level,
        "sample_frames": sample_frames_b64,
        "heatmap_frames": heatmap_frames,
        # Raw data for advanced forensic layers
        "_movement_magnitudes": movement_magnitudes.tolist(),
        "_mouth_variation_raw": round(mouth_std * 100, 1),
    }


def _default_video(
    reason: str,
    frames_analyzed: int = 0,
    samples: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Default neutral result when faces cannot be analyzed."""
    return {
        "face_stability": 50.0,
        "eye_movement": 50.0,
        "mouth_movement": 50.0,
        "video_score": 50.0,
        "frames_analyzed": frames_analyzed,
        "frames_with_face": 0,
        "face_consistency": "No Faces",
        "distortion_level": "Unknown",
        "sample_frames": samples or [],
        "heatmap_frames": [],
        "_movement_magnitudes": [],
        "_mouth_variation_raw": 0.0,
    }


# ══════════════════════════════════════════════
# STEP 8: AUDIO EXTRACTION (moviepy)
# ══════════════════════════════════════════════
def extract_audio(video_path: str, audio_path: str) -> bool:
    """Extract .wav audio track from video using MoviePy."""
    try:
        if not HAS_MOVIEPY:
            return False
        clip = VideoFileClip(video_path)
        if clip.audio is None:
            clip.close()
            return False
        clip.audio.write_audiofile(audio_path, logger=None)
        clip.close()
        return True
    except Exception as e:
        print(f"[DeepGuard] Audio extraction failed: {e}")
        return False


# ══════════════════════════════════════════════
# STEP 3: AUDIO ANALYSIS FUNCTION
# ══════════════════════════════════════════════
def analyze_audio(audio_path: str) -> Dict[str, Any]:
    """
    Analyzes audio using librosa.
    Evaluates pitch variation (YIN) and energy distribution (RMS).
    """
    if not os.path.exists(audio_path):
        return _default_audio("No audio track available")

    try:
        y, sr = librosa.load(audio_path, sr=None, duration=15)
    except Exception as e:
        print(f"[DeepGuard] librosa load failed: {e}")
        return _default_audio("Audio load error")

    duration = float(len(y) / sr)

    # ─── PITCH ANALYSIS (librosa.yin) ───
    try:
        fmin = librosa.note_to_hz("C2")
        fmax = librosa.note_to_hz("C7")
        f0 = librosa.yin(y, fmin=fmin, fmax=fmax, sr=sr)

        f0_valid = f0[(f0 > fmin) & (f0 < fmax)]

        if len(f0_valid) > 5:
            pitch_std = float(np.std(f0_valid))

            if pitch_std < 10:
                pitch_variation = 15.0
            elif pitch_std < 30:
                pitch_variation = 40.0
            elif pitch_std < 120:
                pitch_variation = 85.0
            else:
                pitch_variation = 60.0
        else:
            pitch_variation = 50.0
    except Exception:
        pitch_variation = 50.0

    # ─── ENERGY ANALYSIS (RMS) ───
    rms = librosa.feature.rms(y=y)[0]
    rms_std = float(np.std(rms))

    if rms_std < 0.005:
        energy_variation = 15.0
    elif rms_std < 0.015:
        energy_variation = 40.0
    elif rms_std < 0.08:
        energy_variation = 85.0
    else:
        energy_variation = 65.0

    # ─── COMPOSITE AUDIO SCORE ───
    audio_score = round(pitch_variation * 0.5 + energy_variation * 0.5, 1)

    # Text labels
    pitch_range = (
        "Normal" if pitch_variation >= 70
        else "Narrow" if pitch_variation >= 40
        else "Flat"
    )
    energy_stability = (
        "Natural" if energy_variation >= 70
        else "Uniform" if energy_variation >= 40
        else "Synthetic"
    )
    synthetic_pattern = (
        "Not Detected" if audio_score >= 65
        else "Possible" if audio_score >= 40
        else "Detected"
    )

    # ─── WAVEFORM IMAGE ───
    waveform_b64 = render_waveform(y, sr)

    return {
        "pitch_variation": round(pitch_variation, 1),
        "energy_variation": round(energy_variation, 1),
        "audio_score": audio_score,
        "pitch_range": pitch_range,
        "energy_stability": energy_stability,
        "synthetic_pattern": synthetic_pattern,
        "duration_seconds": round(duration, 1),
        "waveform_b64": waveform_b64,
    }


def _default_audio(reason: str) -> Dict[str, Any]:
    """Default result when audio analysis fails. audio_score = 30."""
    return {
        "pitch_variation": 30.0,
        "energy_variation": 30.0,
        "audio_score": 30.0,
        "pitch_range": "N/A",
        "energy_stability": "N/A",
        "synthetic_pattern": reason,
        "duration_seconds": 0,
        "waveform_b64": None,
    }


def render_waveform(y: np.ndarray, sr: int) -> Optional[str]:
    """Render a dark-themed waveform PNG and return as base64 string."""
    try:
        fig, ax = plt.subplots(figsize=(7, 1.5))
        fig.patch.set_facecolor("#0A0A0F")
        ax.set_facecolor("#0A0A0F")
        times = np.linspace(0, len(y) / sr, num=len(y))
        ax.plot(times, y, color="#FF453A", linewidth=0.25, alpha=0.9)
        ax.set_xlim(0, times[-1])
        ax.set_ylim(-1, 1)
        ax.axis("off")
        buf = io.BytesIO()
        fig.savefig(buf, format="png", bbox_inches="tight", pad_inches=0.05, dpi=130)
        plt.close(fig)
        buf.seek(0)
        return base64.b64encode(buf.read()).decode("utf-8")
    except Exception:
        return None


# ══════════════════════════════════════════════
# LAYER 1: CROSS-MODAL CONSISTENCY ENGINE
# ══════════════════════════════════════════════
def analyze_cross_modal(mouth_variation_raw: float, energy_variation: float) -> Dict[str, Any]:
    """
    Compare lip movement variation with audio energy variation.
    High sync = mouth moves when audio energy is present.
    Low sync = potential audio-visual mismatch (dubbed/spliced).
    """
    sync_diff = abs(mouth_variation_raw - energy_variation)

    if sync_diff < 20:
        sync_score = round(90 - sync_diff * 0.5, 1)
        sync_status = "High"
    elif sync_diff < 50:
        sync_score = round(70 - (sync_diff - 20) * 0.67, 1)
        sync_status = "Moderate"
    else:
        sync_score = round(max(50 - (sync_diff - 50) * 0.5, 5), 1)
        sync_status = "Low"

    # Explanation
    if sync_status == "High":
        explanation = "Strong synchronization between lip movement and audio energy indicates consistent audio-visual alignment."
    elif sync_status == "Moderate":
        explanation = "Moderate synchronization detected — minor discrepancies between lip movement and audio energy patterns."
    else:
        explanation = "Low synchronization detected between lip movement and audio energy, indicating possible audio-visual mismatch or dubbed content."

    return {
        "sync_score": sync_score,
        "sync_status": sync_status,
        "sync_diff": round(sync_diff, 1),
        "explanation": explanation,
    }


def _default_cross_modal() -> Dict[str, Any]:
    return {
        "sync_score": 50.0,
        "sync_status": "N/A",
        "sync_diff": 0.0,
        "explanation": "Cross-modal analysis skipped — insufficient audio or visual data.",
    }


# ══════════════════════════════════════════════
# LAYER 2: TEMPORAL ANOMALY DETECTION
# ══════════════════════════════════════════════
def detect_temporal_anomalies(movement_magnitudes: List[float]) -> Dict[str, Any]:
    """
    Detect sudden facial position spikes (frame-to-frame jumps).
    A spike > 2x average movement = temporal anomaly.
    """
    if len(movement_magnitudes) < 3:
        return _default_temporal()

    mags = np.array(movement_magnitudes)
    avg_movement = float(np.mean(mags))
    threshold = avg_movement * 2.0 if avg_movement > 0 else 1.0

    anomaly_frames = []
    for i, mag in enumerate(mags):
        if mag > threshold:
            anomaly_frames.append(i)

    anomaly_count = len(anomaly_frames)

    # Score: more anomalies → lower score
    if anomaly_count == 0:
        temporal_score = 95.0
    elif anomaly_count <= 2:
        temporal_score = 75.0
    elif anomaly_count <= 5:
        temporal_score = 50.0
    elif anomaly_count <= 10:
        temporal_score = 30.0
    else:
        temporal_score = 10.0

    # Summary
    if anomaly_count == 0:
        summary = "No temporal anomalies detected — facial movement is consistent across all frames."
    elif anomaly_count <= 3:
        frame_str = ", ".join(str(f) for f in anomaly_frames[:5])
        summary = f"Detected {anomaly_count} minor facial movement spike(s) at frame position(s) {frame_str}."
    else:
        frame_str = ", ".join(str(f) for f in anomaly_frames[:5])
        summary = f"Detected {anomaly_count} significant temporal anomalies. First occurrences at positions {frame_str}. Indicates potential frame splicing or generation artifacts."

    return {
        "anomaly_count": anomaly_count,
        "anomaly_frames": anomaly_frames[:10],  # cap at 10 for JSON size
        "temporal_score": round(temporal_score, 1),
        "summary": summary,
    }


def _default_temporal() -> Dict[str, Any]:
    return {
        "anomaly_count": 0,
        "anomaly_frames": [],
        "temporal_score": 50.0,
        "summary": "Temporal analysis skipped — insufficient face detection data.",
    }


# ══════════════════════════════════════════════
# LAYER 3: ADVANCED CONFIDENCE ENGINE
# ══════════════════════════════════════════════
def compute_advanced_confidence(video: Dict, audio: Dict) -> Dict[str, Any]:
    """
    Multi-factor confidence = how much usable signal the system had.
    NOT whether the media is real or fake.
    """
    frames_analyzed = video["frames_analyzed"]
    frames_with_face = video["frames_with_face"]
    audio_available = audio["synthetic_pattern"] not in ("No audio track available", "Audio load error")

    # Sub-scores
    frame_coverage = min(frames_analyzed / 100 * 100, 100)

    if frames_analyzed > 0:
        face_detection_rate = (frames_with_face / frames_analyzed) * 100
    else:
        face_detection_rate = 0.0

    audio_score_component = 100.0 if audio_available else 40.0

    # Composite
    confidence_score = round(
        frame_coverage * 0.4
        + face_detection_rate * 0.3
        + audio_score_component * 0.3,
        1,
    )

    if confidence_score > 80:
        confidence_level = "High"
    elif confidence_score > 50:
        confidence_level = "Moderate"
    else:
        confidence_level = "Low"

    return {
        "confidence_score": round(confidence_score, 1),
        "confidence_level": confidence_level,
        "frame_coverage": round(frame_coverage, 1),
        "face_detection_rate": round(face_detection_rate, 1),
        "audio_available": audio_available,
    }


# ══════════════════════════════════════════════
# LAYER 4: FORENSIC SIGNATURE GENERATOR
# ══════════════════════════════════════════════
def generate_forensic_signature(video_score: float, audio_score: float, sync_score: float) -> str:
    """
    Compact forensic classification string.
    Format: VIS-<level> | AUD-<level> | SYNC-<level>
    """
    def _level(score: float) -> str:
        if score > 70:
            return "LOW"
        elif score > 40:
            return "MED"
        else:
            return "HIGH"

    vis = _level(video_score)
    aud = _level(audio_score)
    sync = _level(sync_score)

    return f"VIS-{vis} | AUD-{aud} | SYNC-{sync}"


# ══════════════════════════════════════════════
# SUSPICION FACTOR GENERATOR (ENHANCED)
# ══════════════════════════════════════════════
def generate_suspicion_factors(
    video: Dict, audio: Dict,
    cross_modal: Dict, temporal: Dict,
) -> List[str]:
    """Generate concrete suspicion flags from all analysis layers."""
    factors = []

    # Visual
    if video["face_stability"] < 50:
        factors.append("Facial instability detected")
    if video["eye_movement"] < 50:
        factors.append("Abnormal eye movement")
    if video["mouth_movement"] < 50:
        factors.append("Low mouth movement variation")
    if video["frames_with_face"] == 0:
        factors.append("No human faces detected in analyzed frames")

    # Audio
    if audio["pitch_variation"] < 50:
        factors.append("Flat pitch pattern")
    if audio["energy_variation"] < 50:
        factors.append("Uniform audio energy")

    # Cross-modal
    if cross_modal["sync_status"] == "Low":
        factors.append("Audio-visual synchronization mismatch detected")
    elif cross_modal["sync_status"] == "Moderate":
        factors.append("Borderline audio-visual sync discrepancy")

    # Temporal
    if temporal["anomaly_count"] > 3:
        factors.append(f"Multiple temporal anomalies detected ({temporal['anomaly_count']} spikes)")
    elif temporal["anomaly_count"] > 0:
        factors.append(f"Minor temporal anomalies detected ({temporal['anomaly_count']} spike(s))")

    if not factors:
        factors.append("No strong suspicion indicators identified")

    return factors


# ══════════════════════════════════════════════
# AI REASONING GENERATOR (ENHANCED)
# ══════════════════════════════════════════════
def generate_ai_reasoning(
    video: Dict, audio: Dict, status: str,
    cross_modal: Dict, temporal: Dict, confidence: Dict,
) -> str:
    """Generate a comprehensive forensic explanation paragraph."""
    parts = []

    # Visual
    fs = video["face_stability"]
    if fs > 70:
        parts.append("stable facial positioning across frames")
    elif fs > 40:
        parts.append("moderate facial position variance")
    else:
        parts.append("significant facial landmark instability")

    em = video["eye_movement"]
    if em > 70:
        parts.append("natural eye blinking patterns")
    elif em > 40:
        parts.append("reduced eye blinking frequency")
    else:
        parts.append("minimal or absent eye blinking")

    mm = video["mouth_movement"]
    if mm > 70:
        parts.append("natural mouth movement variation consistent with speech")
    elif mm > 40:
        parts.append("limited mouth movement variation")
    else:
        parts.append("very low mouth dynamic range suggesting synthetic lip sync")

    if video["frames_with_face"] == 0:
        parts = ["no detectable human faces in the analyzed frames"]

    # Temporal
    tc = temporal["anomaly_count"]
    if tc > 3:
        parts.append(f"with {tc} temporal anomalies indicating possible frame splicing")
    elif tc > 0:
        parts.append(f"with {tc} minor temporal spike(s)")

    visual_text = ", ".join(parts)

    # Audio
    sp = audio["synthetic_pattern"]
    if sp == "Not Detected":
        audio_text = "Audio signals showed natural pitch and energy variation"
    elif sp == "Possible":
        audio_text = "Audio signals exhibited borderline uniformity in pitch or energy"
    elif sp == "Detected":
        audio_text = "Audio signals displayed patterns consistent with synthetic voice generation"
    else:
        audio_text = "No audio track was available for analysis"

    # Cross-modal
    cs = cross_modal["sync_status"]
    if cs == "High":
        cross_text = "Cross-modal analysis confirms strong lip-audio synchronization."
    elif cs == "Moderate":
        cross_text = "Cross-modal analysis indicates moderate lip-audio synchronization with minor discrepancies."
    elif cs == "Low":
        cross_text = "Cross-modal analysis reveals poor lip-audio synchronization, suggesting possible dubbed or manipulated content."
    else:
        cross_text = "Cross-modal analysis was not performed due to insufficient data."

    # Confidence
    cl = confidence["confidence_level"]
    conf_text = f"Detection confidence is {cl.lower()} based on {confidence['frame_coverage']:.0f}% frame coverage and {confidence['face_detection_rate']:.0f}% face detection rate."

    # Conclusion
    if status == "Likely Real":
        conclusion = "Overall, these indicators fall within expected natural parameters."
    elif status == "Suspicious":
        conclusion = "These mixed indicators suggest possible synthetic characteristics that warrant further investigation."
    else:
        conclusion = "These indicators strongly suggest AI-generated or manipulated content."

    return f"The system detected {visual_text}. {audio_text}. {cross_text} {conf_text} {conclusion}"


# ══════════════════════════════════════════════
# MAIN /detect ENDPOINT
# ══════════════════════════════════════════════
def compute_anomaly_score(video_score, audio_score, sync_score, temporal_score) -> float:
    """Calculates weighted anomaly score (0-100, higher is more suspicious)."""
    # System uses 100 as real, 0 as fake for base metrics
    # Convert to anomaly (100 as fake, 0 as real)
    v_anom = 100 - video_score
    a_anom = 100 - audio_score
    s_anom = 100 - sync_score
    t_anom = 100 - temporal_score

    anomaly_score = (
        (v_anom * 0.5) +
        (a_anom * 0.2) +
        (s_anom * 0.2) +
        (t_anom * 0.1)
    )
    return round(anomaly_score, 1)


def classify_content(anomaly_score: float) -> str:
    """Categorizes content based on anomaly threshold."""
    if anomaly_score > 60:
        return "Likely Manipulated"
    elif anomaly_score > 40:
        return "Suspicious"
    else:
        return "Likely Real"


def generate_classification_reason(res: Dict) -> List[str]:
    """Generates human-readable evidence for the classification decision."""
    reasons = []
    video = res["video_analysis"]
    audio = res["audio_analysis"]
    sync = res["cross_modal"]
    temporal = res["temporal_analysis"]

    # Visual reasoning
    if video["face_stability"] < 50:
        reasons.append("Facial instability detected across frames")
    if video["eye_movement"] < 50:
        reasons.append("Abnormal or reduced eye blinking pattern")
    if video["mouth_movement"] < 50:
        reasons.append("Limited mouth movement variation")

    # Audio reasoning
    if audio["pitch_variation"] < 50:
        reasons.append("Flat or synthetic-like pitch detected")
    if audio["energy_variation"] < 50:
        reasons.append("Uniform audio energy pattern detected")

    # Multi-modal reasoning
    if sync["sync_score"] < 50:
        reasons.append("Mismatch between lip movement and audio signals")
    if temporal["anomaly_count"] > 2:
        reasons.append("Sudden temporal spikes detected in facial motion")

    if not reasons:
        reasons.append("No significant forensic anomalies detected")
        
    return reasons


def build_final_explanation(classification: str, reasons: List[str], anomaly_score: float, confidence: float) -> Dict:
    """Builds the final structured explanation object."""
    summary = "The system identified multiple behavioral inconsistencies suggesting potential manipulation." if classification != "Likely Real" \
              else "The system found high behavioral consistency across all forensic layers."
    
    return {
        "label": classification,
        "anomaly_score": anomaly_score,
        "confidence": confidence,
        "reasons": reasons,
        "summary": summary
    }


async def perform_full_forensic_analysis(file_file, filename: str) -> Dict[str, Any]:
    """Helper to run the full multi-layer analysis on a single file."""
    file_ext = os.path.splitext(filename)[1].lower()
    unique_id = uuid.uuid4().hex
    video_path = os.path.join(TEMP_DIR, f"{unique_id}{file_ext}")
    audio_path = os.path.join(TEMP_DIR, f"{unique_id}.wav")

    # Save upload to temp/
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(file_file, buffer)

    # Run Video Analysis
    video_data = analyze_video(video_path)

    # Extract Audio
    audio_extracted = extract_audio(video_path, audio_path)

    # Run Audio Analysis
    audio_data = (
        analyze_audio(audio_path)
        if audio_extracted
        else _default_audio("No audio track available")
    )

    # Cleanup temp files
    for path in (video_path, audio_path):
        if os.path.exists(path):
            os.remove(path)

    # BASE SCORES
    video_score = video_data["video_score"]
    audio_score = audio_data["audio_score"]
    final_score = round((video_score * 0.6) + (audio_score * 0.4), 1)

    # CLASSIFICATION
    if final_score < 40:
        status = "Likely Real"
    elif final_score < 70:
        status = "Suspicious"
    else:
        status = "Likely Manipulated"

    # LAYER 1: CROSS-MODAL CONSISTENCY
    has_audio = audio_data["synthetic_pattern"] not in ("No audio track available", "Audio load error")
    has_face = video_data["frames_with_face"] > 0

    if has_audio and has_face:
        cross_modal = analyze_cross_modal(
            video_data["_mouth_variation_raw"],
            audio_data["energy_variation"],
        )
    else:
        cross_modal = _default_cross_modal()

    # LAYER 2: TEMPORAL ANOMALY DETECTION
    movement_mags = video_data.get("_movement_magnitudes", [])
    if len(movement_mags) >= 3:
        temporal = detect_temporal_anomalies(movement_mags)
    else:
        temporal = _default_temporal()

    # LAYER 3: ADVANCED CONFIDENCE
    confidence_data = compute_advanced_confidence(video_data, audio_data)

    # LAYER 4: FORENSIC SIGNATURE
    forensic_signature = generate_forensic_signature(
        video_score, audio_score, cross_modal["sync_score"],
    )

    # SUSPICION FACTORS
    suspicion_factors = generate_suspicion_factors(
        video_data, audio_data, cross_modal, temporal,
    )

    # AI REASONING
    ai_reasoning = generate_ai_reasoning(
        video_data, audio_data, status,
        cross_modal, temporal, confidence_data,
    )

    # FINAL CLASSIFICATION ENGINE (New)
    anomaly_score = compute_anomaly_score(
        video_score, audio_score, 
        cross_modal["sync_score"], temporal["temporal_score"]
    )
    classification_label = classify_content(anomaly_score)
    
    # Prep intermediate result for reasoning
    temp_res = {
        "video_analysis": {
            "face_stability": video_data["face_stability"],
            "eye_movement": video_data["eye_movement"],
            "mouth_movement": video_data["mouth_movement"],
        },
        "audio_analysis": {
            "pitch_variation": audio_data["pitch_variation"],
            "energy_variation": audio_data["energy_variation"],
        },
        "cross_modal": cross_modal,
        "temporal_analysis": temporal
    }
    reasons = generate_classification_reason(temp_res)
    classification_obj = build_final_explanation(
        classification_label, reasons, anomaly_score, confidence_data["confidence_score"]
    )

    # ENHANCE AI REASONING with classification
    primary_reason = reasons[0] if reasons[0] != "No significant forensic anomalies detected" else "consistent visual patterns"
    ai_reasoning = f"The system classified the content as {classification_label} due to {primary_reason.lower()}. " + ai_reasoning

    return {
        "job_id": f"JOB-{unique_id[:6].upper()}",
        "video_analysis": {
            "face_stability": video_data["face_stability"],
            "eye_movement": video_data["eye_movement"],
            "mouth_movement": video_data["mouth_movement"],
            "video_score": video_score,
        },
        "audio_analysis": {
            "pitch_variation": audio_data["pitch_variation"],
            "energy_variation": audio_data["energy_variation"],
            "audio_score": audio_score,
        },
        "final_analysis": {
            "final_score": final_score,
            "status": status,
        },
        "classification": classification_obj,
        "suspicion_factors": suspicion_factors,
        "ai_reasoning": ai_reasoning,
        "cross_modal": cross_modal,
        "temporal_analysis": temporal,
        "confidence": confidence_data,
        "forensic_signature": forensic_signature,
        "video_score": video_score,
        "audio_score": audio_score,
        "final_score": final_score,
        "status": status,
        "visual_forensics": {
            "frames_analyzed": video_data["frames_analyzed"],
            "frames_with_face": video_data["frames_with_face"],
            "face_consistency": video_data["face_consistency"],
            "distortion_level": video_data["distortion_level"],
            "sample_frames": video_data["sample_frames"],
            "heatmap_frames": video_data.get("heatmap_frames", []),
        },
        "audio_forensics": {
            "pitch_range": audio_data["pitch_range"],
            "energy_stability": audio_data["energy_stability"],
            "synthetic_pattern": audio_data["synthetic_pattern"],
            "duration_seconds": audio_data["duration_seconds"],
            "waveform_b64": audio_data["waveform_b64"],
        },
    }


@app.post("/detect")
async def detect_media(file: UploadFile = File(...)):
    """Main forensic analysis endpoint."""
    if not file.filename:
        return JSONResponse(status_code=400, content={"error": "No filename provided"})

    try:
        result = await perform_full_forensic_analysis(file.file, file.filename)
        return result
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Analysis failed: {e}"})


def compare_results(res_a: Dict, res_b: Dict) -> Dict[str, Any]:
    """Compute differences and insights between two forensic results."""
    score_diff = round(res_b["final_score"] - res_a["final_score"], 1)
    video_diff = round(res_b["video_score"] - res_a["video_score"], 1)
    audio_diff = round(res_b["audio_score"] - res_a["audio_score"], 1)
    
    insights = []
    
    # Video insights
    if abs(video_diff) > 10:
        better = "Video A" if video_diff > 0 else "Video B"
        worse = "Video B" if video_diff > 0 else "Video A"
        insights.append(f"{worse} shows significantly higher facial instability than {better}.")
        
    # Audio insights
    if abs(audio_diff) > 10:
        worse = "Video B" if audio_diff > 0 else "Video A"
        insights.append(f"Audio signals in {worse} exhibit patterns closer to synthetic generation.")

    # Sync insights
    sync_a = res_a["cross_modal"]["sync_score"]
    sync_b = res_b["cross_modal"]["sync_score"]
    if abs(sync_a - sync_b) > 15:
        worse = "Video B" if sync_b < sync_a else "Video A"
        insights.append(f"Lip-audio synchronization is notably weaker in {worse}.")

    # Temporal insights
    temp_a = res_a["temporal_analysis"]["anomaly_count"]
    temp_b = res_b["temporal_analysis"]["anomaly_count"]
    if temp_b > temp_a and temp_b > 2:
        insights.append(f"Video B contains multiple temporal spikes not present in Video A.")
    elif temp_a > temp_b and temp_a > 2:
        insights.append(f"Video A contains multiple temporal spikes not present in Video B.")

    # Dominant anomalies
    if res_a["final_score"] > res_b["final_score"] + 10:
        dominant = "Video A"
    elif res_b["final_score"] > res_a["final_score"] + 10:
        dominant = "Video B"
    else:
        dominant = "Both" if res_a["final_score"] > 50 else "Neither"

    if not insights:
        insights.append("Both files show similar forensic characteristics.")

    return {
        "score_difference": score_diff,
        "video_difference": video_diff,
        "audio_difference": audio_diff,
        "key_insights": insights,
        "dominant_anomalies": dominant,
    }


@app.post("/compare")
async def compare_media(file1: UploadFile = File(...), file2: UploadFile = File(...)):
    """Compare two media files side-by-side."""
    try:
        # Run analyses sequentially to keep it simple/synchronous
        result_a = await perform_full_forensic_analysis(file1.file, file1.filename)
        result_b = await perform_full_forensic_analysis(file2.file, file2.filename)
        
        comparison = compare_results(result_a, result_b)
        
        return {
            "video_A": result_a,
            "video_B": result_b,
            "comparison": comparison
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Comparison failed: {e}"})


# ══════════════════════════════════════════════
# PDF REPORT GENERATOR
# ══════════════════════════════════════════════
def generate_pdf_report(data: Dict[str, Any], output_path: str, job_id: str):
    """
    Generate a professional forensic PDF report using ReportLab.
    """
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40,
    )

    styles = getSampleStyleSheet()

    # Custom styles
    styles.add(ParagraphStyle(
        name="ReportTitle",
        parent=styles["Title"],
        fontSize=22,
        spaceAfter=6,
        textColor=colors.HexColor("#1a1a2e"),
        fontName="Helvetica-Bold",
    ))
    styles.add(ParagraphStyle(
        name="SectionHeader",
        parent=styles["Heading2"],
        fontSize=13,
        spaceBefore=18,
        spaceAfter=8,
        textColor=colors.HexColor("#c0392b"),
        fontName="Helvetica-Bold",
    ))
    styles.add(ParagraphStyle(
        name="SubInfo",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#7f8c8d"),
    ))
    styles.add(ParagraphStyle(
        name="BodyText2",
        parent=styles["Normal"],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#2c3e50"),
    ))
    styles.add(ParagraphStyle(
        name="BulletItem",
        parent=styles["Normal"],
        fontSize=10,
        leading=14,
        leftIndent=20,
        textColor=colors.HexColor("#2c3e50"),
    ))

    elements = []

    # ── TITLE ──
    elements.append(Paragraph("DeepGuard", styles["ReportTitle"]))
    elements.append(Paragraph("Forensic Analysis Report", ParagraphStyle(
        name="Subtitle",
        parent=styles["Normal"],
        fontSize=14,
        textColor=colors.HexColor("#7f8c8d"),
        spaceAfter=4,
    )))
    elements.append(HRFlowable(
        width="100%", thickness=2,
        color=colors.HexColor("#c0392b"),
        spaceAfter=12,
    ))

    # ── 1. HEADER ──
    elements.append(Paragraph("1. Report Information", styles["SectionHeader"]))
    now = datetime.now().strftime("%Y-%m-%d  %H:%M:%S")
    header_data = [
        ["Job ID", job_id],
        ["Date & Time", now],
        ["System", "DeepGuard Forensic API v2.0"],
    ]
    header_table = Table(header_data, colWidths=[120, 380])
    header_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#2c3e50")),
        ("TEXTCOLOR", (1, 0), (1, -1), colors.HexColor("#34495e")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(header_table)

    # ── 2. FINAL RESULT ──
    elements.append(Paragraph("2. Final Result", styles["SectionHeader"]))

    final = data.get("final_analysis", {})
    final_score = final.get("final_score", data.get("final_score", 0))
    status = final.get("status", data.get("status", "Unknown"))

    status_color = (
        colors.HexColor("#27ae60") if status == "Likely Real"
        else colors.HexColor("#f39c12") if status == "Suspicious"
        else colors.HexColor("#e74c3c")
    )

    result_data = [
        ["Final Score", f"{final_score}%"],
        ["Status", status],
        ["Confidence", f"{data.get('confidence', 'N/A')}%"],
    ]
    result_table = Table(result_data, colWidths=[120, 380])
    result_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 11),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#2c3e50")),
        ("TEXTCOLOR", (1, 1), (1, 1), status_color),
        ("FONTNAME", (1, 1), (1, 1), "Helvetica-Bold"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(result_table)

    # ── 3. VIDEO ANALYSIS ──
    elements.append(Paragraph("3. Video Analysis", styles["SectionHeader"]))

    va = data.get("video_analysis", {})
    video_table_data = [
        ["Metric", "Score", "Interpretation"],
        ["Face Stability", f"{va.get('face_stability', 'N/A')}%",
         "Stable" if va.get('face_stability', 0) > 70 else "Moderate" if va.get('face_stability', 0) > 40 else "Unstable"],
        ["Eye Movement", f"{va.get('eye_movement', 'N/A')}%",
         "Normal" if va.get('eye_movement', 0) > 70 else "Reduced" if va.get('eye_movement', 0) > 40 else "Abnormal"],
        ["Mouth Movement", f"{va.get('mouth_movement', 'N/A')}%",
         "Natural" if va.get('mouth_movement', 0) > 70 else "Limited" if va.get('mouth_movement', 0) > 40 else "Static"],
        ["Video Score", f"{va.get('video_score', 'N/A')}%", ""],
    ]
    video_table = Table(video_table_data, colWidths=[150, 100, 250])
    video_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2c3e50")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (1, 0), (1, -1), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bdc3c7")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(video_table)

    # ── 4. AUDIO ANALYSIS ──
    elements.append(Paragraph("4. Audio Analysis", styles["SectionHeader"]))

    aa = data.get("audio_analysis", {})
    audio_table_data = [
        ["Metric", "Score", "Interpretation"],
        ["Pitch Variation", f"{aa.get('pitch_variation', 'N/A')}%",
         "Normal" if aa.get('pitch_variation', 0) > 70 else "Narrow" if aa.get('pitch_variation', 0) > 40 else "Flat"],
        ["Energy Variation", f"{aa.get('energy_variation', 'N/A')}%",
         "Natural" if aa.get('energy_variation', 0) > 70 else "Uniform" if aa.get('energy_variation', 0) > 40 else "Synthetic"],
        ["Audio Score", f"{aa.get('audio_score', 'N/A')}%", ""],
    ]
    audio_table = Table(audio_table_data, colWidths=[150, 100, 250])
    audio_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2c3e50")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (1, 0), (1, -1), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bdc3c7")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(audio_table)

    # ── 5. CROSS-MODAL ANALYSIS ──
    elements.append(Paragraph("5. Cross-Modal Consistency", styles["SectionHeader"]))
    cm = data.get("cross_modal", {})
    cm_table_data = [
        ["Metric", "Value"],
        ["Sync Score", f"{cm.get('sync_score', 'N/A')}%"],
        ["Sync Status", cm.get("sync_status", "N/A")],
        ["Sync Difference", f"{cm.get('sync_diff', 'N/A')}"],
    ]
    cm_table = Table(cm_table_data, colWidths=[150, 350])
    cm_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#8e44ad")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bdc3c7")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(cm_table)
    cm_explanation = cm.get("explanation", "")
    if cm_explanation:
        elements.append(Spacer(1, 4))
        elements.append(Paragraph(cm_explanation, styles["BodyText2"]))

    # ── 6. TEMPORAL ANOMALY DETECTION ──
    elements.append(Paragraph("6. Temporal Anomaly Detection", styles["SectionHeader"]))
    ta = data.get("temporal_analysis", {})
    ta_table_data = [
        ["Metric", "Value"],
        ["Anomaly Count", str(ta.get("anomaly_count", 0))],
        ["Temporal Score", f"{ta.get('temporal_score', 'N/A')}%"],
        ["Anomaly Frames", ", ".join(str(f) for f in ta.get("anomaly_frames", [])[:8]) or "None"],
    ]
    ta_table = Table(ta_table_data, colWidths=[150, 350])
    ta_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2980b9")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bdc3c7")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(ta_table)
    ta_summary = ta.get("summary", "")
    if ta_summary:
        elements.append(Spacer(1, 4))
        elements.append(Paragraph(ta_summary, styles["BodyText2"]))

    # ── 7. CONFIDENCE BREAKDOWN ──
    elements.append(Paragraph("7. Confidence Breakdown", styles["SectionHeader"]))
    conf = data.get("confidence", {})
    conf_table_data = [
        ["Metric", "Value"],
        ["Confidence Score", f"{conf.get('confidence_score', 'N/A')}%"],
        ["Confidence Level", conf.get("confidence_level", "N/A")],
        ["Frame Coverage", f"{conf.get('frame_coverage', 'N/A')}%"],
        ["Face Detection Rate", f"{conf.get('face_detection_rate', 'N/A')}%"],
        ["Audio Available", "Yes" if conf.get("audio_available") else "No"],
    ]
    conf_table = Table(conf_table_data, colWidths=[150, 350])
    conf_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#27ae60")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bdc3c7")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(conf_table)

    # ── 8. FORENSIC SIGNATURE ──
    elements.append(Paragraph("8. Forensic Signature", styles["SectionHeader"]))
    sig = data.get("forensic_signature", "N/A")
    sig_style = ParagraphStyle(
        name="SignatureCode",
        parent=styles["Normal"],
        fontSize=14,
        fontName="Courier-Bold",
        textColor=colors.HexColor("#c0392b"),
        spaceBefore=4,
        spaceAfter=4,
        alignment=1,
    )
    elements.append(Paragraph(sig, sig_style))
    elements.append(Paragraph(
        "Format: VIS-[anomaly] | AUD-[anomaly] | SYNC-[anomaly] — LOW = normal, MED = borderline, HIGH = suspicious",
        styles["SubInfo"],
    ))

    # ── 9. SUSPICION FACTORS ──
    elements.append(Paragraph("9. Suspicion Factors", styles["SectionHeader"]))
    factors = data.get("suspicion_factors", [])
    if factors:
        for factor in factors:
            elements.append(Paragraph(f"\u2022  {factor}", styles["BulletItem"]))
    else:
        elements.append(Paragraph("No suspicion factors identified.", styles["BodyText2"]))

    # ── 10. AI REASONING ──
    elements.append(Paragraph("10. AI Reasoning", styles["SectionHeader"]))
    reasoning = data.get("ai_reasoning", "No reasoning available.")
    elements.append(Paragraph(reasoning, styles["BodyText2"]))

    # ── 11. SYSTEM LIMITATIONS ──
    elements.append(Paragraph("11. System Limitations", styles["SectionHeader"]))
    limitations = [
        "Advanced GAN-based deepfakes with high temporal consistency may bypass heuristic-based anomaly detection.",
        "System relies on observable facial landmark inconsistencies, not deep neural feature verification.",
        "Audio analysis uses spectral heuristics \u2014 sophisticated voice cloning with natural prosody may evade detection.",
        "Detection confidence is dependent on video quality, face visibility, and audio track presence.",
        "Cross-modal analysis assumes synchronous audio-visual capture; pre-processed or re-encoded media may affect results.",
        "Future scope includes transformer-based cross-modal attention networks for enhanced forensic accuracy.",
    ]
    for lim in limitations:
        elements.append(Paragraph(f"\u2022  {lim}", styles["BulletItem"]))

    # ── FOOTER ──
    elements.append(Spacer(1, 30))
    elements.append(HRFlowable(
        width="100%", thickness=1,
        color=colors.HexColor("#bdc3c7"),
        spaceAfter=8,
    ))
    elements.append(Paragraph(
        "This report was generated by the DeepGuard Forensic Analysis System. "
        "Results are based on heuristic analysis and should be reviewed by a qualified forensic analyst.",
        ParagraphStyle(
            name="Footer",
            parent=styles["Normal"],
            fontSize=8,
            textColor=colors.HexColor("#95a5a6"),
            alignment=1,  # center
        ),
    ))

    doc.build(elements)


@app.post("/report")
async def generate_report(request: Request):
    """Generate a forensic PDF report from analysis JSON."""
    try:
        data = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={"error": "Invalid JSON body"})

    job_id = data.get("job_id", f"JOB-{uuid.uuid4().hex[:6].upper()}")
    pdf_filename = f"deepguard_report_{job_id}.pdf"
    pdf_path = os.path.join(TEMP_DIR, pdf_filename)

    try:
        generate_pdf_report(data, pdf_path, job_id)
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"PDF generation failed: {e}"})

    return FileResponse(
        path=pdf_path,
        filename=pdf_filename,
        media_type="application/pdf",
    )


# ══════════════════════════════════════════════
# HEALTH CHECK
# ══════════════════════════════════════════════
@app.get("/")
async def root():
    return {"status": "online", "system": "DeepGuard Forensic API v2.0"}
