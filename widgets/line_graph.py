from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QColor, QPen
from PyQt6.QtCore import QTimer, Qt
import time

from core import core
from theme import Theme

class LineGraphWidget(QWidget):
    def __init__(self, data_source_key: str, label: str | None = None, max_points=200):
        super().__init__()
        self.data_source_key = data_source_key
        self.label = label or data_source_key
        self.max_points = max_points
        self.data = []

        self.timer = QTimer()
        self.timer.timeout.connect(self.update_data)
        self.timer.start(50)

        self.setMinimumHeight(200)

    def update_data(self):
        value = core.get(self.data_source_key)
        self.data.append(value)
        if len(self.data) > self.max_points:
            self.data.pop(0)
        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.fillRect(self.rect(), Theme.background)

        pen = QPen(Theme.foreground, 2)
        painter.setPen(pen)

        w = self.width()
        h = self.height()

        if not self.data:
            return

        x_scale = w / self.max_points
        y_max = max(self.data) + 1
        y_min = min(self.data) - 1
        y_range = y_max - y_min

        path = []
        for i, value in enumerate(self.data):
            x = i * x_scale
            y = h - ((value - y_min) / y_range) * h
            path.append((x, y))

        for i in range(1, len(path)):
            x1, y1 = map(int, path[i - 1])
            x2, y2 = map(int, path[i])
            painter.drawLine(x1, y1, x2, y2)

        # Draw label in corner
        painter.setPen(QPen(Theme.foreground))
        painter.drawText(10, 20, f"{self.label}: {core.get_str(self.data_source_key)}")
