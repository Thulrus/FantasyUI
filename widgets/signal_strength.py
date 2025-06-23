from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QPen, QBrush, QFont, QLinearGradient
from PyQt6.QtCore import QTimer, Qt, QRectF, QPointF
import math

from core import core
from theme import Theme


class SignalStrengthWidget(QWidget):

    def __init__(self,
                 data_source_key: str,
                 bars=5):
        super().__init__()
        self.data_source_key = data_source_key
        core_value = core.values[data_source_key]
        self.label = core_value.name
        self.bars = bars

        # Get min/max from core
        core_value = core.values[data_source_key]
        self.min_val = core_value.min_val
        self.max_val = core_value.max_val
        self.units = core_value.units

        self.timer = QTimer()
        self.timer.timeout.connect(self.update)
        self.timer.start(100)  # Slightly slower update for signal effect

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.fillRect(self.rect(), Theme.background)

        w = self.width()
        h = self.height()
        margin = 10
        
        # Reserve space for label and value
        label_height = 20
        signal_area_height = h - 2 * margin - label_height
        signal_start_y = margin + label_height

        # Get value and normalize
        value = core.get(self.data_source_key)
        norm = (value - self.min_val) / (self.max_val - self.min_val)
        norm = max(0.0, min(1.0, norm))

        # Calculate bar dimensions
        total_bar_width = w - 2 * margin - 30  # Leave space for signal waves
        bar_width = total_bar_width / self.bars
        bar_gap = bar_width * 0.2
        actual_bar_width = bar_width - bar_gap
        
        # Calculate how many bars to fill
        filled_bars = norm * self.bars
        
        # Draw signal strength bars
        for i in range(self.bars):
            # Each bar gets progressively taller
            bar_height = signal_area_height * (i + 1) / self.bars * 0.8
            bar_x = margin + i * bar_width
            bar_y = signal_start_y + signal_area_height - bar_height
            bar_rect = QRectF(bar_x, bar_y, actual_bar_width, bar_height)

            # Determine bar state and color
            if i < int(filled_bars):
                # Fully active bar
                if norm > 0.7:  # Strong signal - green
                    color = Theme.accent
                elif norm > 0.4:  # Medium signal - yellow
                    color = Theme.accent.darker(120)
                else:  # Weak signal - red
                    color = Theme.accent.darker(180)
                painter.setPen(Qt.PenStyle.NoPen)
                painter.setBrush(QBrush(color))
            elif i == int(filled_bars) and (filled_bars % 1) > 0:
                # Partially active bar
                partial = filled_bars % 1
                color = Theme.accent.darker(int(150 * (1 - partial)))
                painter.setPen(Qt.PenStyle.NoPen)
                painter.setBrush(QBrush(color))
            else:
                # Inactive bar
                painter.setPen(QPen(Theme.foreground.darker(150), 1))
                painter.setBrush(QBrush(Theme.foreground.darker(200)))

            painter.drawRoundedRect(bar_rect, 2, 2)

        # Draw radio wave symbol on the right
        wave_x = w - margin - 25
        wave_center_y = signal_start_y + signal_area_height / 2
        
        # Draw concentric arcs to represent radio waves
        painter.setPen(QPen(Theme.foreground.darker(100), 2))
        for i in range(3):
            radius = 8 + i * 5
            # Only draw if signal is strong enough for this wave
            if norm > (i * 0.3):
                alpha = int(255 * (norm - i * 0.3) / (1 - i * 0.3)) if i * 0.3 < 1 else 255
                pen_color = Theme.foreground
                pen_color.setAlpha(alpha)
                painter.setPen(QPen(pen_color, 1))
                
                # Draw arc (right half circle)
                wave_rect = QRectF(wave_x - radius, wave_center_y - radius, 
                                 radius * 2, radius * 2)
                painter.drawArc(wave_rect, -30 * 16, 60 * 16)  # 60 degree arc

        # Draw antenna base
        painter.setPen(QPen(Theme.foreground, 2))
        antenna_x = wave_x
        antenna_bottom = wave_center_y + 8
        antenna_top = wave_center_y - 8
        painter.drawLine(QPointF(antenna_x, antenna_bottom), QPointF(antenna_x, antenna_top))
        
        # Draw antenna tip
        painter.setBrush(QBrush(Theme.foreground))
        painter.drawEllipse(QRectF(antenna_x - 2, antenna_top - 2, 4, 4))

        # Draw label at top
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(10)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(
            QRectF(margin, margin, w - 2 * margin, label_height),
            Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter,
            self.label)

        # Draw signal strength percentage on the right side of label
        signal_percent = f"{int(norm * 100)}%"
        if norm > 0.7:
            painter.setPen(QPen(Theme.accent))
        elif norm > 0.4:
            painter.setPen(QPen(Theme.accent.darker(120)))
        else:
            painter.setPen(QPen(Theme.accent.darker(180)))
            
        font.setBold(True)
        painter.setFont(font)
        painter.drawText(
            QRectF(w - 60, margin, 50, label_height),
            Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter,
            signal_percent)