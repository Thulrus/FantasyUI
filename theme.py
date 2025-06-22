# theme.py

from PyQt6.QtGui import QColor

class Theme:
    # General Colors
    background = QColor(10, 10, 30)
    foreground = QColor(0, 255, 0)

    # Blinking light colors
    light_off = QColor(30, 30, 30)
    light_on = QColor(0, 255, 0)
    light_alert = QColor(255, 0, 0)
    light_warning = QColor(255, 165, 0)

    # Add more colors for gauges, terminals, etc., as needed
