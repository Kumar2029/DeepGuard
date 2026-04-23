import cv2
import numpy as np
import scipy.io.wavfile as wavfile
import os
try:
    from moviepy.editor import VideoFileClip, AudioFileClip
    has_moviepy = True
except ImportError:
    has_moviepy = False

width, height = 640, 480
fps = 30
duration = 3 # seconds

print("Generating synthetic video frames...")
fourcc = cv2.VideoWriter_fourcc(*'mp4v')
out = cv2.VideoWriter('temp_video_only.mp4', fourcc, fps, (width, height))

for i in range(fps * duration):
    # Create a simple moving circle pattern to simulate "movement" resembling faces for the naive algorithm
    frame = np.zeros((height, width, 3), dtype=np.uint8)
    
    # Draw a face-like circle that moves around
    center_x = width // 2 + int(100 * np.sin(i * 0.1))
    center_y = height // 2 + int(50 * np.cos(i * 0.1))
    
    cv2.circle(frame, (center_x, center_y), 80, (200, 150, 150), -1)
    
    # Make some quick flashes to simulate "synthetic errors" randomly
    if i % 15 == 0:
        cv2.rectangle(frame, (0, 0), (width, height), (255, 255, 255), -1)

    out.write(frame)
    
out.release()
print("Saved temporary video track.")

print("Generating synthetic audio waveform...")
sample_rate = 44100
t = np.linspace(0, duration, int(sample_rate * duration))
# Generate a strange robotic oscillating tone to simulate an "AI cloned voice" signature for librosa
audio_data = 0.5 * np.sin(2 * np.pi * 440 * t + 10 * np.sin(2 * np.pi * 2 * t)) * (1 + 0.5 * np.sin(2 * np.pi * 10 * t))
# Convert to 16-bit PCM
audio_data = np.int16(audio_data / np.max(np.abs(audio_data)) * 32767)
wavfile.write('temp_audio_only.wav', sample_rate, audio_data)
print("Saved temporary audio track.")

if has_moviepy:
    print("Muxing audio and video together...")
    video = VideoFileClip('temp_video_only.mp4')
    audio = AudioFileClip('temp_audio_only.wav')
    final_video = video.set_audio(audio)
    final_video.write_videofile('synthetic_deepfake_test.mp4', logger=None)
    
    # Cleanup
    os.remove('temp_video_only.mp4')
    os.remove('temp_audio_only.wav')
    print("SUCCESS: Master test file 'synthetic_deepfake_test.mp4' generated.")
else:
    print("SUCCESS: MoviePy unavaliable, left as 'temp_video_only.mp4' and 'temp_audio_only.wav'")
