from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QColor, QPen, QFont
from PyQt6.QtCore import QTimer, Qt, QRectF
import math

from core import core
from theme import Theme

class CircularGaugeWidget(QWidget):
    def __init__(self, data_source_key: str, label: str | None = None, parent=None, dimensions=(200, 200)):
        super().__init__(parent)
        self.data_source_key = data_source_key
        self.label = label or data_source_key
        self.dimensions = dimensions

        # Get min/max from core
        core_value = core.values[data_source_key]
        self.min_val = core_value.min_val
        self.max_val = core_value.max_val
        self.units = core_value.units

        self.timer = QTimer()
        self.timer.timeout.connect(self.update)
        self.timer.start(50)

        self.setMinimumSize(*dimensions)

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.fillRect(self.rect(), Theme.background)

        w = self.width()
        h = self.height()
        margin = 20
        radius = min(w, h) // 2 - margin

        center_x = w // 2
        center_y = h // 2

        # Draw background circle
        pen_bg = QPen(Theme.foreground.darker(150), 16)
        painter.setPen(pen_bg)
        painter.drawArc(
            QRectF(center_x - radius, center_y - radius, 2 * radius, 2 * radius),
            0, 16 * 360
        )

        # Get value and normalize
        value = core.get(self.data_source_key)
        norm = (value - self.min_val) / (self.max_val - self.min_val)
        norm = max(0.0, min(1.0, norm))

        # Draw value arc
        pen_val = QPen(Theme.accent, 16)
        painter.setPen(pen_val)
        # Start at 180 deg, span 270 deg (like a gauge)
        start_angle = 180  # Start at 12 o'clock
        span_angle = 360 * norm
        painter.drawArc(
            QRectF(center_x - radius, center_y - radius, 2 * radius, 2 * radius),
            int((90 - start_angle - span_angle) * 16),  # PyQt uses 1/16 deg, 0 deg is 3 o'clock
            int(span_angle * 16)
        )

        # Draw value text
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(18)
        font.setBold(True)
        painter.setFont(font)
        value_str = f"{value} {self.units}".strip()
        painter.drawText(self.rect(), Qt.AlignmentFlag.AlignCenter, value_str)

        # Draw label
        font.setPointSize(12)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(
            QRectF(center_x - radius, center_y + radius // 8, 2 * radius, 40),
            Qt.AlignmentFlag.AlignHCenter | Qt.AlignmentFlag.AlignTop,
            self.label)
        