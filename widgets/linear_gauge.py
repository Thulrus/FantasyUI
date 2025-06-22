from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QPen, QFont
from PyQt6.QtCore import QTimer, Qt, QRectF

from core import core
from theme import Theme


class LinearGaugeWidget(QWidget):

    def __init__(self,
                 data_source_key: str,
                 label: str | None = None,
                 parent=None,
                 dimensions=(300, 60)):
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
        margin = 10
        bar_height = h // 3

        # Draw background bar
        bar_rect = QRectF(margin, h // 2 - bar_height // 2, w - 2 * margin,
                          bar_height)
        painter.setPen(QPen(Theme.foreground.darker(150), 2))
        painter.setBrush(Theme.foreground.darker(150))
        painter.drawRoundedRect(bar_rect, bar_height / 2, bar_height / 2)

        # Get value and normalize
        value = core.get(self.data_source_key)
        norm = (value - self.min_val) / (self.max_val - self.min_val)
        norm = max(0.0, min(1.0, norm))

        # Draw value bar
        value_rect = QRectF(margin, h // 2 - bar_height // 2,
                            (w - 2 * margin) * norm, bar_height)
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(Theme.accent)
        painter.drawRoundedRect(value_rect, bar_height / 2, bar_height / 2)

        # Draw value text
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(14)
        font.setBold(True)
        painter.setFont(font)
        value_str = f"{value} {self.units}".strip()
        painter.drawText(self.rect(), Qt.AlignmentFlag.AlignCenter, value_str)

        # Draw label
        font.setPointSize(14)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(
            QRectF(margin, margin, w - 2 * margin, 20),
            Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter,
            self.label)
        
