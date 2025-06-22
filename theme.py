# theme.py

from PyQt6.QtGui import QColor


class Theme:
    window_background = QColor(12, 22, 24)
    accent = QColor(0, 150, 136)

    # General Colors
    background = QColor(0, 70, 67)
    foreground = QColor(244, 241, 187)

    # Blinking light colors
    light_off = QColor(30, 30, 30)
    light_on = QColor(244, 241, 187)
    light_alert = QColor(237, 106, 90)
    light_warning = QColor(155, 193, 188)

    # Add more colors for gauges, terminals, etc., as needed
