# theme.py

from PyQt6.QtGui import QColor


class Theme:
    window_background = QColor(12, 22, 24)
    
    # General Colors
    background = QColor(0, 70, 67)
    foreground = QColor(244, 241, 187)
    
    accent = QColor(0, 150, 136)
    accent_darker = accent.darker(150)  # Darker version of the accent color
    accent_light = accent.lighter(150)  # Lighter version of the accent color
    text_color = QColor(244, 241, 187)
    danger = QColor(237, 106, 90)  # Red for danger or errors
    warning = QColor(155, 193, 188)  # Cyan for warnings
    info = QColor(0, 150, 136)  # Green for informational messages
    dull = QColor(30, 30, 30)
