from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QPen, QBrush, QFont, QLinearGradient, QRadialGradient, QColor
from PyQt6.QtCore import QTimer, Qt, QRectF, QPointF
import math
import time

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

        # Animation state
        self.sweep_angle = 0.0
        self.pulse_phase = 0.0
        self.frequency_bands = 16  # Number of frequency segments
        
        self.timer = QTimer()
        self.timer.timeout.connect(self.update_animation)
        self.timer.start(50)  # Smooth 20fps animation

    def update_animation(self):
        # Sweep animation
        self.sweep_angle += 3.0  # Degrees per frame
        if self.sweep_angle >= 360:
            self.sweep_angle = 0
            
        # Pulse animation for strong signals
        self.pulse_phase += 0.2
        if self.pulse_phase >= 2 * math.pi:
            self.pulse_phase = 0
            
        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.fillRect(self.rect(), Theme.background)

        w = self.width()
        h = self.height()
        margin = 15
        
        # Reserve space for label and value
        label_height = 25
        display_area_height = h - 2 * margin - label_height
        display_start_y = margin + label_height

        # Get value and normalize
        value = core.get(self.data_source_key)
        norm = (value - self.min_val) / (self.max_val - self.min_val)
        norm = max(0.0, min(1.0, norm))
        print(f"Signal value: {value}, normalized: {norm:.2f}")
        # Calculate center and radius for circular display
        center_x = w // 2
        center_y = display_start_y + display_area_height // 2
        max_radius = min(w - 2 * margin, display_area_height) // 2 - 10

        # Draw frequency spectrum background
        self.draw_frequency_spectrum(painter, center_x, center_y, max_radius, norm)
        
        # Draw sweeping scanner
        self.draw_sweep_scanner(painter, center_x, center_y, max_radius, norm)
        
        # Draw signal strength indicator
        self.draw_signal_indicator(painter, center_x, center_y, max_radius, norm)
        
        # Draw central display
        self.draw_central_display(painter, center_x, center_y, max_radius * 0.3, norm)

        # Draw label at top
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(11)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(
            QRectF(margin, margin, w - 2 * margin, label_height),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            self.label)

    def draw_frequency_spectrum(self, painter, center_x, center_y, radius, norm):
        """Draw the frequency spectrum background"""
        painter.setPen(QPen(Theme.foreground.darker(150), 1))
        
        # Draw concentric circles
        for i in range(3):
            circle_radius = radius * (0.4 + i * 0.2)
            painter.drawEllipse(QRectF(center_x - circle_radius, center_y - circle_radius,
                                     circle_radius * 2, circle_radius * 2))
        
        # Draw frequency band lines
        for i in range(self.frequency_bands):
            angle = i * 360 / self.frequency_bands
            angle_rad = math.radians(angle)
            
            start_x = center_x + math.cos(angle_rad) * radius * 0.4
            start_y = center_y + math.sin(angle_rad) * radius * 0.4
            end_x = center_x + math.cos(angle_rad) * radius
            end_y = center_y + math.sin(angle_rad) * radius
            
            painter.drawLine(QPointF(start_x, start_y), QPointF(end_x, end_y))

    def draw_sweep_scanner(self, painter, center_x, center_y, radius, norm):
        """Draw the sweeping scanner beam"""
        if norm > 0.1:  # Only show sweep if there's some signal
            # Create gradient for sweep beam
            gradient = QRadialGradient(center_x, center_y, radius)
            beam_color = QColor(Theme.accent)  # Create a copy
            beam_color.setAlpha(int(100 * norm))
            gradient.setColorAt(0, beam_color)
            beam_color.setAlpha(0)
            gradient.setColorAt(1, beam_color)
            
            painter.setBrush(QBrush(gradient))
            painter.setPen(Qt.PenStyle.NoPen)
            
            # Draw sweep sector
            sweep_width = 15  # Degrees
            start_angle = int((self.sweep_angle - sweep_width/2) * 16)
            span_angle = int(sweep_width * 16)
            
            painter.drawPie(QRectF(center_x - radius, center_y - radius,
                                 radius * 2, radius * 2),
                          start_angle, span_angle)

    def draw_signal_indicator(self, painter, center_x, center_y, radius, norm):
        """Draw signal strength indicators on the perimeter"""
        # Draw signal strength dots around the perimeter
        for i in range(self.frequency_bands):
            angle = i * 360 / self.frequency_bands
            angle_rad = math.radians(angle)
            
            # Simulate signal strength at this frequency
            # Stronger signal near the sweep position
            angle_diff = abs(angle - self.sweep_angle)
            if angle_diff > 180:
                angle_diff = 360 - angle_diff
            
            signal_strength = norm * (1 - angle_diff / 180) * 0.8 + norm * 0.2
            signal_strength = max(0, min(1, signal_strength))
            
            if signal_strength > 0.1:
                dot_x = center_x + math.cos(angle_rad) * radius * 1.1
                dot_y = center_y + math.sin(angle_rad) * radius * 1.1
                
                # Color based on signal strength - create copies
                if signal_strength > 0.7:
                    color = QColor(Theme.danger)
                elif signal_strength > 0.4:
                    color = QColor(Theme.warning)
                else:
                    color = QColor(Theme.accent)
                
                # Add pulse effect for strong signals
                pulse_factor = 1.0
                if signal_strength > 0.6:
                    pulse_factor = 1.0 + 0.3 * math.sin(self.pulse_phase) * signal_strength
                
                dot_size = 4 * signal_strength * pulse_factor
                painter.setBrush(QBrush(color))
                painter.setPen(Qt.PenStyle.NoPen)
                painter.drawEllipse(QRectF(dot_x - dot_size/2, dot_y - dot_size/2,
                                         dot_size, dot_size))

    def draw_central_display(self, painter, center_x, center_y, radius, norm):
        """Draw the central signal strength display"""
        # Draw central circle background
        painter.setPen(QPen(Theme.foreground.darker(130), 2))
        painter.setBrush(QBrush(Theme.background.lighter(110)))
        painter.drawEllipse(QRectF(center_x - radius, center_y - radius,
                                 radius * 2, radius * 2))
        
        # Draw signal strength percentage
        signal_percent = f"{int(norm * 100)}%"
        
        # Color based on signal strength - create copies
        if norm > 0.7:
            text_color = QColor(Theme.accent)
        elif norm > 0.4:
            text_color = QColor(Theme.accent).darker(120)
        else:
            text_color = QColor(Theme.accent).darker(160)
            
        font = QFont()
        font.setPointSize(14)
        font.setBold(True)
        painter.setFont(font)
        
        # Add glow effect for strong signals
        if norm > 0.7:
            glow_color = QColor(Theme.accent)
            glow_color.setAlpha(50)
            painter.setPen(QPen(glow_color, 4))
            painter.drawText(
                QRectF(center_x - radius * 0.8, center_y - 10, radius * 1.6, 20),
                Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
                signal_percent)
        
        # Main text
        painter.setPen(QPen(text_color))
        painter.drawText(
            QRectF(center_x - radius * 0.8, center_y - 10, radius * 1.6, 20),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            signal_percent)
        
        # Draw "SIGNAL" label below percentage
        font.setPointSize(8)
        font.setBold(False)
        painter.setFont(font)
        painter.setPen(QPen(Theme.foreground.darker(120)))
        painter.drawText(
            QRectF(center_x - radius * 0.8, center_y + 5, radius * 1.6, 15),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            "SIGNAL")