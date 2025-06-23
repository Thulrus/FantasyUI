# widgets/radar_map.py
import math
import random
import time

from PyQt6.QtWidgets import QWidget
from PyQt6.QtGui import QPainter, QColor, QPen
from PyQt6.QtCore import QTimer, QPointF, QPoint
from noise import pnoise2

from theme import Theme

class ShadowBlip:
    def __init__(self, x, y, created_time):
        self.x = x
        self.y = y
        self.created_time = created_time
        self.fade_duration = 15.0  # shadows fade much slower
    
    def get_alpha(self, current_time):
        """Calculate alpha value for shadow blip"""
        time_since_creation = current_time - self.created_time
        if time_since_creation > self.fade_duration:
            return 0
        fade_progress = time_since_creation / self.fade_duration
        return max(0, 200 * (1 - fade_progress))  # Max alpha of 200 for shadows

class Target:
    def __init__(self):
        self.x = random.uniform(-1, 1) # random position in [-1, 1]
        self.y = random.uniform(-1, 1)
        self.vx = random.uniform(-0.0003, 0.0003) # small random velocity
        self.vy = random.uniform(-0.0003, 0.0003)
        self.last_revealed = 0.0  # timestamp when last revealed
        self.fade_duration = 1.5  # seconds to fade out
        self.last_shadow_time = 0.0  # last time we created a shadow blip
        self.label = self.generate_label()  # Unique alphanumeric identifier
        self.ever_revealed = False  # Track if this target has ever been revealed
        self.threat_level = random.randint(0, 100)  # Random threat level

    def generate_label(self):
        """Generate a random alphanumeric label between 3 and 5 characters"""
        chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-"
        length = random.randint(3, 5)
        return ''.join(random.choice(chars) for _ in range(length))

    def get_threat_color(self):
        """Return the appropriate background color based on threat level"""
        if self.threat_level <= 50:
            return Theme.accent
        elif self.threat_level <= 90:
            return Theme.warning
        else:
            return Theme.danger

    def update(self):
        self.x += self.vx
        self.y += self.vy
        # wraparound
        self.x = (self.x + 1.0) % 2.0 - 1.0
        self.y = (self.y + 1.0) % 2.0 - 1.0

    def angle(self):
        return math.atan2(self.y, self.x)

    def distance(self):
        return math.sqrt(self.x**2 + self.y**2)

    def get_alpha(self, current_time):
        """Calculate alpha value based on time since last revealed"""
        time_since_reveal = current_time - self.last_revealed
        if time_since_reveal > self.fade_duration:
            return 0  # Fully faded
        fade_progress = time_since_reveal / self.fade_duration
        return max(0, 255 * (1 - fade_progress))

class RadarMapWidget(QWidget):
    def __init__(self, resolution=100):
        super().__init__()
        self.setMinimumSize(300, 300)

        self.sweep_angle = 0.0
        self.sweep_speed = 0.1  # radians per frame

        self.targets = [Target() for _ in range(12)]
        self.shadow_blips = []  # List to store shadow blips
        self.map_res = resolution
        self.terrain_noise_scale = 2.0
        self.terrain_seed = random.randint(0, 10000)  # Random seed for terrain
        
        # Movement/scrolling variables
        self.scroll_speed = 0.0002  # How fast we appear to move through terrain
        self.scroll_offset_x = 0.0
        self.scroll_offset_y = 0.0

        self.timer = QTimer()
        self.timer.timeout.connect(self.update_frame)
        self.timer.start(33)  # ~30 FPS

        self.start_time = time.time()

    def update_frame(self):
        self.sweep_angle += self.sweep_speed
        self.sweep_angle %= 2 * math.pi

        # Update scroll offset (simulate forward movement)
        self.scroll_offset_y += self.scroll_speed  # Move "forward" (down on screen)
        
        # Update targets relative to our movement
        for t in self.targets:
            t.update()
            # Apply scroll offset to make targets appear to move relative to us
            t.y += self.scroll_speed

        # Update shadow blips relative to our movement
        for shadow in self.shadow_blips:
            shadow.y += self.scroll_speed

        # Clean up expired shadow blips
        current_time = time.time()
        self.shadow_blips = [blip for blip in self.shadow_blips if blip.get_alpha(current_time) > 0]

        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.fillRect(self.rect(), Theme.background)

        w = self.width()
        h = self.height()
        
        # Scale factor for zooming in - adjust this to change zoom level
        zoom_factor = 1.5
        
        # Calculate the radar "radius" based on the larger dimension
        r = max(w, h) / 2 * zoom_factor
        cx = w / 2
        cy = h / 2
        current_time = time.time()

        def map_to_screen(x, y):
            return QPointF(cx + x * r, cy + y * r)

        # Draw terrain contour lines with scroll offset
        terrain_pen = QPen(Theme.foreground, 1)
        painter.setPen(terrain_pen)
        
        # Define contour levels
        contour_levels = [-0.3, -0.1, 0.1, 0.3, 0.5, 0.7]
        contour_tolerance = 0.05
        
        for i in range(self.map_res - 1):
            for j in range(self.map_res - 1):
                x = (i / self.map_res) * 2 - 1
                y = (j / self.map_res) * 2 - 1
                d = math.sqrt(x ** 2 + y ** 2)
                if d > 1:
                    continue  # outside radar circle
                
                # Apply scroll offset to terrain coordinates (subtract to move terrain backward)
                terrain_x = x - self.scroll_offset_x
                terrain_y = y - self.scroll_offset_y
                
                # Get screen position
                screen_pos = map_to_screen(x, y)
                
                # Only draw if it's within the widget bounds
                if (0 <= screen_pos.x() <= w and 0 <= screen_pos.y() <= h):
                    # Sample noise at current point and neighbors (with scroll offset)
                    x_step = 2.0 / self.map_res
                    y_step = 2.0 / self.map_res
                    
                    n_current = self.get_terrain_height(terrain_x, terrain_y)
                    n_right = self.get_terrain_height(terrain_x + x_step, terrain_y)
                    n_down = self.get_terrain_height(terrain_x, terrain_y + y_step)
                    
                    # Check if a contour line crosses through this cell
                    for level in contour_levels:
                        # Check horizontal edge
                        if ((n_current <= level <= n_right) or 
                            (n_right <= level <= n_current)):
                            # Draw horizontal contour segment
                            t = (level - n_current) / (n_right - n_current) if n_right != n_current else 0.5
                            contour_x = x + t * x_step
                            contour_screen = map_to_screen(contour_x, y)
                            if (0 <= contour_screen.x() <= w and 0 <= contour_screen.y() <= h):
                                painter.drawPoint(contour_screen)
                        
                        # Check vertical edge
                        if ((n_current <= level <= n_down) or 
                            (n_down <= level <= n_current)):
                            # Draw vertical contour segment
                            t = (level - n_current) / (n_down - n_current) if n_down != n_current else 0.5
                            contour_y = y + t * y_step
                            contour_screen = map_to_screen(x, contour_y)
                            if (0 <= contour_screen.x() <= w and 0 <= contour_screen.y() <= h):
                                painter.drawPoint(contour_screen)

        # Draw shadow blips (behind everything else)
        for shadow in self.shadow_blips:
            alpha = shadow.get_alpha(current_time)
            if alpha > 0:
                screen_pos = map_to_screen(shadow.x, shadow.y)
                
                # Only draw if it's within the widget bounds
                if (0 <= screen_pos.x() <= w and 0 <= screen_pos.y() <= h):
                    shadow_color = QColor(Theme.accent_light)
                    shadow_color.setAlpha(int(alpha))
                    painter.setPen(QPen(shadow_color, 2))
                    painter.drawPoint(screen_pos)

        # Draw sweep arm (extends from center outward)
        sweep_x = cx + r * math.cos(self.sweep_angle)
        sweep_y = cy + r * math.sin(self.sweep_angle)
        painter.setPen(QPen(Theme.accent_darker, 1))
        painter.drawLine(int(cx), int(cy), int(sweep_x), int(sweep_y))

        # Draw target blips with fade effect
        reveal_width = math.pi / 60  # radians
        shadow_interval = 0.5  # Create shadow blip every 0.5 seconds when revealed
        
        for t in self.targets:
            angle_diff = abs((t.angle() - self.sweep_angle + math.pi) % (2 * math.pi) - math.pi)
            
            # Update last revealed time if currently being swept
            if angle_diff < reveal_width:
                t.last_revealed = current_time
                t.ever_revealed = True  # Mark as having been revealed
                
                # Create shadow blip if enough time has passed
                if current_time - t.last_shadow_time >= shadow_interval:
                    shadow = ShadowBlip(t.x, t.y, current_time)
                    self.shadow_blips.append(shadow)
                    t.last_shadow_time = current_time
            
            screen_pos = map_to_screen(t.x, t.y)
            
            # Only process if it's within the widget bounds
            if (0 <= screen_pos.x() <= w and 0 <= screen_pos.y() <= h):
                # Draw target blip if it should be visible (recently revealed)
                alpha = t.get_alpha(current_time)
                if alpha > 0:
                    blip_color = QColor(Theme.accent_light)
                    blip_color.setAlpha(int(alpha))
                    painter.setPen(QPen(blip_color, 4))
                    painter.drawPoint(screen_pos)
                
                # Draw label if target has ever been revealed
                if t.ever_revealed:
                    # Set font for label
                    font = painter.font()
                    font.setPointSize(8)
                    painter.setFont(font)
                    
                    # Calculate label position (offset from target)
                    label_x = screen_pos.x() + 8
                    label_y = screen_pos.y() - 8
                    
                    # Measure text size for background
                    metrics = painter.fontMetrics()
                    text_rect = metrics.boundingRect(t.label)
                    
                    # Draw background rectangle with padding
                    padding = 2
                    bg_rect = text_rect.adjusted(-padding, -padding, padding, padding)
                    bg_rect.moveTopLeft(QPoint(int(label_x), int(label_y - text_rect.height())))
                    painter.fillRect(bg_rect, t.get_threat_color())
                    
                    # Draw the label text centered in the background
                    painter.setPen(QPen(Theme.background, 1))
                    text_x = bg_rect.left() + padding
                    text_y = bg_rect.bottom() - padding
                    painter.drawText(text_x, text_y, t.label)

        # Draw grid lines (optional aesthetic)
        grid_color = QColor(Theme.accent_darker)
        grid_color.setAlpha(60)  # Make grid very subtle
        painter.setPen(QPen(grid_color, 1))
        
        # Vertical and horizontal lines through center
        painter.drawLine(int(cx), 0, int(cx), h)
        painter.drawLine(0, int(cy), w, int(cy))
        
        # Draw grid circles that extend beyond the widget bounds
        for radius_factor in [0.25, 0.5, 0.75, 1.0, 1.25]:
            grid_radius = r * radius_factor
            painter.drawEllipse(QPointF(cx, cy), grid_radius, grid_radius)

    def get_terrain_height(self, x, y):
        """Get terrain height using multiple octaves for guaranteed variety"""
        height = 0.0
        amplitude = 1.0
        frequency = self.terrain_noise_scale
        
        # Use 3 octaves of noise
        for octave in range(3):
            height += amplitude * pnoise2(
                x * frequency, 
                y * frequency, 
                base=self.terrain_seed + octave * 1000
            )
            amplitude *= 0.5
            frequency *= 2.0
        
        return height
