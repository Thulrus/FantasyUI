# widgets/perlin_grid.py
from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QColor
from PyQt6.QtCore import QTimer, QRect
import random
import time
from noise import pnoise3  # Perlin noise

from theme import Theme

class PerlinLightGrid(QWidget):
    def __init__(self, rows=5, cols=10, time_interval=500, parent=None):
        super().__init__(parent)
        self.rows = rows
        self.cols = cols
        self.time_interval = time_interval
        self.lights = [[Theme.light_off for _ in range(cols)] for _ in range(rows)]
        self.noise_seed = random.randint(0, 10000)
        self.noise_time = 0.0

        self.timer = QTimer()
        self.timer.timeout.connect(self.blink_lights)
        self.timer.start(self.time_interval)

        self.setMinimumHeight(150)

    def set_time_interval(self, interval_ms):
        self.time_interval = interval_ms
        self.timer.setInterval(self.time_interval)

    def blink_lights(self):
        # Use Perlin noise for smooth transitions
        self.noise_time += 0.05  # Controls speed of change
        for r in range(self.rows):
            for c in range(self.cols):
                # 3D Perlin noise: (row, col, time)
                n = pnoise3(
                    r * 0.3, c * 0.3, self.noise_time + self.noise_seed
                )
                # Normalize n from [-1, 1] to [0, 1]
                n = (n + 1) / 2
                if n < 0.6:
                    self.lights[r][c] = Theme.light_off
                elif n < 0.7:
                    self.lights[r][c] = Theme.light_on
                elif n < 0.8:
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
