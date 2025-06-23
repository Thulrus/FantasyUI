from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QColor, QPen, QFont
from PyQt6.QtCore import QTimer, Qt
import time

from core import core
from theme import Theme

class LineGraphWidget(QWidget):
    def __init__(self, data_source_key: str, label: str | None = None, max_points=200, time_scale=1.0, dimensions=(800, 200), parent=None):
        super().__init__(parent)
        self.data_source_key = data_source_key
        self.label = label or data_source_key
        self.max_points = max_points
        self.data = []
        self.timestamps = []  # Store timestamps for each data point
        self.time_scale = time_scale
        self.dimensions = dimensions
        core_value = core.values[data_source_key]
        self.y_min = core_value.min_val
        self.y_max = core_value.max_val

        self.timer = QTimer()
        self.timer.timeout.connect(self.update_data)
        self.timer.start(50)

        self.setMinimumHeight(200)

    def update_data(self):
        value = core.get(self.data_source_key)
        now = time.time()
        self.data.append(value)
        self.timestamps.append(now)

        # Remove points outside the visible time window
        time_window = self.max_points * self.time_scale
        while self.timestamps and self.timestamps[0] < now - time_window:
            self.data.pop(0)
            self.timestamps.pop(0)

        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.fillRect(self.rect(), Theme.background)

        padding = 8  # Slightly more padding for clarity

        w = self.width() - 2 * padding
        h = self.height() - 2 * padding

        # Draw grid overlay
        grid_pen = QPen(QColor(120, 200, 255, 120), 1, Qt.PenStyle.DotLine)  # Brighter, more visible
        painter.setPen(grid_pen)
        grid_lines = 8  # Number of grid lines

        # Vertical grid lines
        for i in range(grid_lines + 1):
            x = padding + int(i * w / grid_lines)
            painter.drawLine(x, padding, x, padding + h)

        # Horizontal grid lines
        for i in range(grid_lines + 1):
            y = padding + int(i * h / grid_lines)
            painter.drawLine(padding, y, padding + w, y)

        # Draw the line graph
        if not self.data:
            return

        pen = QPen(Theme.foreground, 2)
        painter.setPen(pen)

        now = time.time()
        time_window = self.max_points * self.time_scale  # seconds

        points = [
            (t, v) for t, v in zip(self.timestamps, self.data)
            if t >= now - time_window
        ]
        if not points:
            return

        # Use fixed range instead of auto-scaling
        y_range = self.y_max - self.y_min

        t0 = now - time_window
        path = []
        for t, value in points:
            x = padding + ((t - t0) / time_window) * w
            # Clamp value to the specified range
            clamped_value = max(self.y_min, min(self.y_max, value))
            y = padding + h - ((clamped_value - self.y_min) / y_range) * h
            path.append((x, y))

        for i in range(1, len(path)):
            x1, y1 = map(int, path[i - 1])
            x2, y2 = map(int, path[i])
            painter.drawLine(x1, y1, x2, y2)

        # Draw label in corner (inside padding)
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(10)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(padding + 4, padding + 16, f"{self.label}: {core.get_str(self.data_source_key)}")
