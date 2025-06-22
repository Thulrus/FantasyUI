# widgets/blinking_grid.py
from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QColor
from PyQt6.QtCore import QTimer, QRect
import random

from theme import Theme

class BlinkingLightGrid(QWidget):
    def __init__(self, rows=5, cols=10, blink_interval=500, parent=None):
        super().__init__(parent)
        self.rows = rows
        self.cols = cols
        self.lights = [[Theme.light_off for _ in range(cols)] for _ in range(rows)]
        self.blink_interval = blink_interval
        self.timer = QTimer()
        self.timer.timeout.connect(self.blink_lights)
        self.timer.start(self.blink_interval)

        self.setMinimumHeight(150)

    def blink_lights(self):
        for r in range(self.rows):
            for c in range(self.cols):
                roll = random.random()
                if roll < 0.8:
                    self.lights[r][c] = Theme.light_off
                elif roll < 0.9:
                    self.lights[r][c] = Theme.light_on
                elif roll < 0.95:
                    self.lights[r][c] = Theme.light_warning
                else:
                    self.lights[r][c] = Theme.light_alert
        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.fillRect(self.rect(), Theme.background)

        w = self.width()
        h = self.height()

        light_w = w / self.cols
        light_h = h / self.rows

        for r in range(self.rows):
            for c in range(self.cols):
                color = self.lights[r][c]
                rect = QRect(
                    int(c * light_w),
                    int(r * light_h),
                    int(light_w - 4),
                    int(light_h - 4)
                )
                painter.fillRect(rect, color)
