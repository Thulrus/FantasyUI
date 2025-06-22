from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QPen, QFont
from PyQt6.QtCore import QTimer, Qt

from core import core
from theme import Theme

class LargeTextWidget(QWidget):
    def __init__(self, data_source_key: str, label: str | None = None, font_size=48, parent=None):
        super().__init__(parent)
        self.data_source_key = data_source_key
        self.label = label or data_source_key
        self.font_size = font_size

        self.timer = QTimer()
        self.timer.timeout.connect(self.update_display)
        self.timer.start(50)

        self.setMinimumHeight(100)

    def update_display(self):
        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.fillRect(self.rect(), Theme.background)

        # Set up font
        font = QFont()
        font.setPointSize(self.font_size)
        painter.setFont(font)
        painter.setPen(QPen(Theme.foreground))

        # Get current value
        current_value = core.get_str(self.data_source_key)
        
        # Draw the large text in the center
        painter.drawText(self.rect(), Qt.AlignmentFlag.AlignCenter, current_value)

        # Draw label in top-left corner if provided
        if self.label != self.data_source_key:
            small_font = QFont()
            small_font.setPointSize(12)
            painter.setFont(small_font)
            painter.setPen(QPen(Theme.foreground.darker(150)))
            painter.drawText(10, 20, self.label)