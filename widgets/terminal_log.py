# widgets/terminal_log.py
from PyQt6.QtWidgets import QWidget, QTextEdit
from PyQt6.QtCore import QTimer
from PyQt6.QtGui import QFont
import random
import time

from theme import Theme

TERMINAL_MESSAGES = [
    "INIT_SEQ -> handshake complete",
    "SYS_PWR -> nominal",
    "CORE_TEMP -> +4.8C rise detected",
    "VECTOR_LOCK -> engaged",
    "THRUST_CAL -> 99.76%",
    "NET_MON -> 2 external pings lost",
    "SHLD_GRID -> phase alignment ok",
    "DRONE_LNK -> sync in 22ms",
    "FSK_MUX -> band edge reached",
    "RADIATION -> spike, 3.12mSv",
    "NAV_DATA -> refreshing ephemeris",
    "GRAV_WELL -> distortion detected",
    "ANTENNA_02 -> retarget success",
]

class TerminalLog(QWidget):
    def __init__(self):
        super().__init__()

        self.terminal = QTextEdit(self)
        self.terminal.setReadOnly(True)
        self.terminal.setStyleSheet(f"""
            background-color: rgb({Theme.background.red()}, {Theme.background.green()}, {Theme.background.blue()});
            color: rgb({Theme.foreground.red()}, {Theme.foreground.green()}, {Theme.foreground.blue()});
            border: none;
        """)
        font = QFont("Courier", 10)
        self.terminal.setFont(font)

        self.timer = QTimer()
        self.timer.timeout.connect(self.add_line)
        self.timer.start(300)

    def add_line(self):
        timestamp = time.strftime("%H:%M:%S")
        message = random.choice(TERMINAL_MESSAGES)
        self.terminal.append(f"[{timestamp}] {message}")

        # Limit buffer size
        max_lines = 100
        if self.terminal.document().blockCount() > max_lines:
            cursor = self.terminal.textCursor()
            from PyQt6.QtGui import QTextCursor
            cursor.movePosition(QTextCursor.MoveOperation.Start)
            cursor.select(QTextCursor.SelectionType.LineUnderCursor)
            cursor.removeSelectedText()
            cursor.deleteChar()
