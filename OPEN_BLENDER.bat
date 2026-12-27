@echo off
setlocal
set "BLENDER=%~dp0..\blender-4.5.3-windows-x64\blender.exe"
if exist "%BLENDER%" (
    start "" "%BLENDER%" "%~dp0blender\Voltera.blend"
) else (
    start "" "%~dp0blender\Voltera.blend"
)
