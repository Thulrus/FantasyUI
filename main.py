# main.py
import sys
from PyQt6.QtWidgets import QApplication, QMainWindow, QWidget, QVBoxLayout
from widgets.line_graph import LineGraphWidget
from widgets.blinking_grid import BlinkingLightGrid
from widgets.terminal_log import TerminalLog



class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Fictional User Interface")
        self.setGeometry(100, 100, 1000, 600)

        self.central_widget = QWidget()
        self.setCentralWidget(self.central_widget)

        layout = QVBoxLayout()
        self.central_widget.setLayout(layout)

        self.blinking_grid = BlinkingLightGrid(rows=6, cols=24)
        self.terminal_log = TerminalLog()
        self.graph1 = LineGraphWidget("engine_temp", label="Engine Temp")
        self.graph2 = LineGraphWidget("fusion_core_output", label="Fusion Output")
        
        layout.addWidget(self.graph1)
        layout.addWidget(self.graph2)
        layout.addWidget(self.blinking_grid)
        layout.addWidget(self.terminal_log)



if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = MainWindow()
    window.show()
    sys.exit(app.exec())
