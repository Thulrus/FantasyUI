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

        left_padding = 8   # Small padding on left
        right_padding = 50 # More padding on right for labels
        top_padding = 8
        bottom_padding = 8

        w = self.width() - left_padding - right_padding
        h = self.height() - top_padding - bottom_padding

        # Draw grid overlay
        grid_pen = QPen(QColor(120, 200, 255, 120), 1, Qt.PenStyle.DotLine)  # Brighter, more visible
        painter.setPen(grid_pen)
        grid_lines = 8  # Number of grid lines

        # Vertical grid lines
        for i in range(grid_lines + 1):
            x = left_padding + int(i * w / grid_lines)
            painter.drawLine(x, top_padding, x, top_padding + h)

        # Horizontal grid lines with value labels
        y_range = self.y_max - self.y_min
        for i in range(grid_lines + 1):
            y = top_padding + int(i * h / grid_lines)
            painter.drawLine(left_padding, y, left_padding + w, y)
            
            # Calculate the value this grid line represents
            # Note: y coordinates are inverted (0 is at top)
            value_ratio = 1.0 - (i / grid_lines)  # Invert because top = max value
            grid_value = self.y_min + (value_ratio * y_range)
            
            # Draw value label on the right side
            label_font = QFont()
            label_font.setPointSize(8)
            painter.setFont(label_font)
            painter.setPen(QPen(QColor(160, 160, 160), 1, Qt.PenStyle.DotLine))  # Subtle gray color

            # Format the value nicely (adjust decimal places as needed)
            label_text = f"{grid_value:.1f}"
            # Position label to the right of the graph area
            painter.drawText(left_padding + w + 8, y + 4, label_text)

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
            x = left_padding + ((t - t0) / time_window) * w
            # Clamp value to the specified range
            clamped_value = max(self.y_min, min(self.y_max, value))
            y = top_padding + h - ((clamped_value - self.y_min) / y_range) * h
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
        painter.drawText(left_padding + 4, top_padding + 16, f"{self.label}: {core.get_str(self.data_source_key)}")
