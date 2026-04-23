$ErrorActionPreference = 'Stop'
Write-Host "Cloning Flutter SDK to D:\flutter\sdk..."
New-Item -ItemType Directory -Force -Path D:\flutter | Out-Null
git clone https://github.com/flutter/flutter.git -b stable D:\flutter\sdk

Write-Host "Adding Flutter to User PATH environment variable..."
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath -notlike "*D:\flutter\sdk\bin*") {
    $newPath = $userPath + ";D:\flutter\sdk\bin"
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Host "Successfully added D:\flutter\sdk\bin to User PATH."
} else {
    Write-Host "PATH already contains Flutter bin."
}

$env:Path += ";D:\flutter\sdk\bin"

Write-Host "Running flutter precache..."
flutter precache
Write-Host "Running flutter doctor..."
flutter doctor
