# main.py
import sys
from PyQt6.QtWidgets import QApplication, QMainWindow, QWidget, QVBoxLayout, QGridLayout
from widgets.line_graph import LineGraphWidget
from widgets.blinking_grid import BlinkingLightGrid
from widgets.terminal_log import TerminalLog
from widgets.large_text import LargeTextWidget
from widgets.perlin_grid import PerlinLightGrid
from widgets.circular_gauge import CircularGaugeWidget
from widgets.linear_gauge import LinearGaugeWidget
from widgets.vertical_gauge import VerticalGaugeWidget
from widgets.radar_map import RadarMapWidget
from widgets.signal_strength import SignalStrengthWidget
from theme import Theme  # Assuming you have a theme module for colors


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Fictional User Interface")
        self.setGeometry(100, 100, 1000, 600)
        #set the window background color to Theme.background
        self.setStyleSheet(f"background-color: rgb({Theme.window_background.red()}, {Theme.window_background.green()}, {Theme.window_background.blue()});")

        self.central_widget = QWidget()
        self.setCentralWidget(self.central_widget)

        layout = QGridLayout()
        self.central_widget.setLayout(layout)

        layout.setColumnStretch(0, 1)
        layout.setColumnStretch(1, 1)
        layout.setColumnStretch(2, 1)
        layout.setColumnStretch(3, 1)
        layout.setColumnStretch(4, 1)
        layout.setColumnStretch(5, 1)
        layout.setRowStretch(0, 1)
        layout.setRowStretch(1, 1)
        layout.setRowStretch(2, 1)
        layout.setRowStretch(3, 1)
        

        # Add widgets to the layout
        self.engine_temp_graph = LineGraphWidget("engine_temp")
        layout.addWidget(self.engine_temp_graph, 0, 0, 1, 2)  # row 0, column 0, span 1 row, 2 columns

        self.fusion_graph = LineGraphWidget("fusion_core_output", time_scale=0.2)
        layout.addWidget(self.fusion_graph, 1, 0, 1, 2)  # row 1, column 0, span 1 row, 2 columns

        self.terminal_log = TerminalLog()
        layout.addWidget(self.terminal_log, 2, 2, 1, 2)  # row 2, column 2, span 1 row, 2 columns

        self.large_text1 = LargeTextWidget("engine_temp", font_size=48)
        layout.addWidget(self.large_text1, 0, 2)  # row 0, column 2

        self.large_text2 = LargeTextWidget("fusion_core_output", font_size=48)
        layout.addWidget(self.large_text2, 1, 2)  # row 1, column 2

        self.perlin_grid = PerlinLightGrid(rows=10, cols=30, time_interval=100)
        layout.addWidget(self.perlin_grid, 2, 0, 1, 2)  # row 2, column 0, span 1 row, 2 columns

        self.blinking_grid = BlinkingLightGrid(rows=5, cols=8, blink_interval=500)
        layout.addWidget(self.blinking_grid, 3, 0)  # row 3, column 0
        
        self.circular_gauge = CircularGaugeWidget("plasma_pressure")
        layout.addWidget(self.circular_gauge, 3, 1)  # row 3, column 1

        self.linear_gauge = LinearGaugeWidget("coolant_flow")
        layout.addWidget(self.linear_gauge, 3, 2)  # row 3, column 2

        self.vertical_gaugeA = VerticalGaugeWidget("fuel_cell_a")
        layout.addWidget(self.vertical_gaugeA, 0, 3)  # row 0, column 3

        self.vertical_gaugeB = VerticalGaugeWidget("fuel_cell_b")
        layout.addWidget(self.vertical_gaugeB, 1, 3)  # row 1, column 3

        self.thruster_temp_graph = LineGraphWidget("thruster_temp", time_scale=0.1)
        layout.addWidget(self.thruster_temp_graph, 3, 3)  # row 3, column 3
        
        self.radar_map = RadarMapWidget()
        layout.addWidget(self.radar_map, 0, 4, 2, 2)  # row 0, column 4, span 2 rows, 2 columns
        
        self.signal_strength_widget = SignalStrengthWidget("signal_strength")
        layout.addWidget(self.signal_strength_widget, 2, 4, 2, 2)  # row 2, column 4, span 2 rows, 2 columns
        

if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = MainWindow()
    window.show()
    sys.exit(app.exec())
