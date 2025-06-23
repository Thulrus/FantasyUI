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
        # Draw signal strength bars radiating outward from each frequency line
        for i in range(self.frequency_bands):
            angle = i * 360 / self.frequency_bands
            angle_rad = math.radians(angle)
            
            # Calculate signal strength at this frequency based on sweep position
            # Make signal stronger when sweep is nearby (same direction)
            angle_diff = abs(angle - self.sweep_angle)
            if angle_diff > 180:
                angle_diff = 360 - angle_diff
            
            # Fix: Signal should appear WHERE the sweep is, not opposite
            proximity_factor = 1 - (angle_diff / 45)  # Narrower sweep effect (was 90)
            proximity_factor = max(0, proximity_factor)
            
            # Base signal strength with sweep enhancement
            signal_strength = norm * 0.2 + norm * proximity_factor * 0.8  # More sweep influence
            signal_strength = max(0, min(1, signal_strength))
            
            if signal_strength > 0.05:  # Lower threshold for visibility
                # Make bars much bigger and more prominent
                inner_radius = radius * 0.7  # Start closer to center
                outer_radius = radius * (0.7 + 0.5 * signal_strength)  # Extend further out
                
                # Calculate positions
                inner_x = center_x + math.cos(angle_rad) * inner_radius
                inner_y = center_y + math.sin(angle_rad) * inner_radius
                outer_x = center_x + math.cos(angle_rad) * outer_radius
                outer_y = center_y + math.sin(angle_rad) * outer_radius
                
                # Color based on signal strength
                if signal_strength > 0.7:
                    color = QColor(Theme.accent)
                elif signal_strength > 0.4:
                    color = QColor(Theme.accent).darker(120)
                else:
                    color = QColor(Theme.accent).darker(160)
                
                # Add pulse effect for strong signals
                pulse_factor = 1.0
                if signal_strength > 0.6:
                    pulse_factor = 1.0 + 0.3 * math.sin(self.pulse_phase) * signal_strength
                
                # Make lines much thicker
                line_width = max(3, int(8 * signal_strength * pulse_factor))  # Much thicker
                
                # Draw the signal bar
                painter.setPen(QPen(color, line_width, Qt.PenStyle.SolidLine))
                painter.drawLine(QPointF(inner_x, inner_y), QPointF(outer_x, outer_y))
                
                # Add larger dots at the tips for strong signals
                if signal_strength > 0.3:  # Lower threshold for dots
                    dot_size = 6 * signal_strength * pulse_factor  # Much bigger dots
                    painter.setBrush(QBrush(color))
                    painter.setPen(Qt.PenStyle.NoPen)
                    painter.drawEllipse(QRectF(outer_x - dot_size/2, outer_y - dot_size/2,
                                                dot_size, dot_size))

    def draw_central_display(self, painter, center_x, center_y, radius, norm):
        """Draw the central display showing the current value and units."""
        # Draw central circle
        painter.setBrush(QBrush(Theme.background.lighter(120)))
        painter.setPen(QPen(Theme.accent, 2))
        painter.drawEllipse(QRectF(center_x - radius, center_y - radius, radius * 2, radius * 2))

        # Draw value text
        value = core.get(self.data_source_key)
        painter.setPen(QPen(Theme.foreground))
        font = QFont()
        font.setPointSize(13)
        font.setBold(True)
        painter.setFont(font)
        painter.drawText(
            QRectF(center_x - radius, center_y - 18, radius * 2, 24),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            f"{value:.1f}")

        # Draw units text
        font.setPointSize(9)
        font.setBold(False)
        painter.setFont(font)
        painter.drawText(
            QRectF(center_x - radius, center_y + 4, radius * 2, 18),
            Qt.AlignmentFlag.AlignCenter | Qt.AlignmentFlag.AlignVCenter,
            self.units)