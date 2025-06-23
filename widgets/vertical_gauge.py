from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QPen, QFont
from PyQt6.QtCore import QTimer, Qt, QRectF

from core import core
from theme import Theme


class VerticalGaugeWidget(QWidget):

    def __init__(self,
                 data_source_key: str,
                 label: str | None = None,
                 parent=None,
                 dimensions=(80, 300),
                 segments=10):
        super().__init__(parent)
        self.data_source_key = data_source_key
        self.label = label or data_source_key
        self.dimensions = dimensions
        self.segments = segments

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
        margin = 10
        bar_width = w // 3
        
        # Reserve space for label and value text
        label_height = 25
        value_height = 25
        gauge_start_y = margin + label_height
        gauge_height = h - 2 * margin - label_height - value_height
        gauge_end_y = gauge_start_y + gauge_height

        # Get value and normalize
        value = core.get(self.data_source_key)
        norm = (value - self.min_val) / (self.max_val - self.min_val)
        norm = max(0.0, min(1.0, norm))

        # Calculate segment dimensions
        segment_height = gauge_height / self.segments
        segment_gap = 2
        actual_segment_height = segment_height - segment_gap
        
        # Calculate how many segments to fill
        filled_segments = int(norm * self.segments)
        partial_fill = (norm * self.segments) - filled_segments

        # Draw segments from bottom to top
        for i in range(self.segments):
            # Calculate segment position (bottom to top)
            segment_y = gauge_end_y - (i + 1) * segment_height
            segment_rect = QRectF(w // 2 - bar_width // 2, segment_y,
                                bar_width, actual_segment_height)

            # Determine segment color
            if i < filled_segments:
                # Fully filled segment
                painter.setPen(Qt.PenStyle.NoPen)
                painter.setBrush(Theme.accent)
            elif i == filled_segments and partial_fill > 0:
                # Partially filled segment
                painter.setPen(Qt.PenStyle.NoPen)
                painter.setBrush(Theme.accent.darker(int(150 * (1 - partial_fill))))
            else:
                # Empty segment
                painter.setPen(QPen(Theme.foreground.darker(150), 1))
                painter.setBrush(Theme.foreground.darker(200))

            painter.drawRoundedRect(segment_rect, 3, 3)

        # Draw label at top
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(12)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(
            QRectF(margin, margin, w - 2 * margin, label_height),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            self.label)

        # Draw value text at bottom
        font.setPointSize(12)
        font.setBold(True)
        painter.setFont(font)
        value_str = f"{value}"
        if self.units:
            value_str += f" {self.units}"
        
        painter.drawText(
            QRectF(margin, h - margin - value_height, w - 2 * margin, value_height),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            value_str)