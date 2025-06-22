# widgets/terminal_log.py
from PyQt6.QtWidgets import QWidget, QTextEdit, QVBoxLayout, QSizePolicy
from PyQt6.QtCore import QTimer
from PyQt6.QtGui import QFont, QTextCursor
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
    "LIFE_SUPPORT -> O2 scrubbers optimal",
    "CARGO_BAY_3 -> pressure stable",
    "DOCK_CTRL -> airlock cycle complete",
    "REACTOR_CTRL -> neutron flux nominal",
    "SHIELD_EMITTER -> field harmonics synced",
    "FTL_DRIVE -> precharge at 87%",
    "COMM_ARRAY -> signal lock acquired",
    "BIO_SCAN -> no anomalies detected",
    "HULL_INTEGRITY -> microfracture sealed",
    "THRUSTER_4 -> vector realigned",
    "CRYO_POD_12 -> occupant stable",
    "GRAV_GEN -> output at 1.02g",
    "SOLAR_COLLECTOR -> panel 2 retracted",
    "SECURITY -> level 2 clearance granted",
    "NAV_AI -> course plotted to HD 40307g",
    "FUEL_CELL -> hydrogen reserves at 62%",
    "DOCKING_PORT_1 -> maglocks engaged",
    "SENSOR_SUITE -> deep scan initiated",
    "MED_BAY -> auto-suture complete",
    "DATA_CORE -> checksum verified",
    "PLASMA_VENT -> cycle initiated",
    "COOLANT_LOOP -> flow rate nominal",
    "ESCAPE_POD_5 -> ready for launch",
    "QUANTUM_COMMS -> entanglement stable",
    "ENGINEERING -> maintenance drone deployed",
    "CIC -> command uplink stable",
    "WEAPON_SYS -> safeties disengaged",
    "ASTROGATION -> star chart updated",
    "ENV_CTRL -> humidity at 41%",
    "REACTOR_SHIELD -> neutron flux spike",
    "MAGNETIC_CLAMP -> cargo secured",
    "EXTERNAL_CAM_7 -> feed offline",
    "INTERNAL_DIAG -> all systems green",
    "POWER_GRID -> reroute complete",
    "AI_CORE -> logic cycle 0x1A2B",
    "DOCKING_SEQ -> clearance received",
    "HYPERDRIVE -> coolant flush required",
    "LIFEBOAT -> beacon ping acknowledged",
    "FUSION_CHAMBER -> ignition sequence armed",
    "NAV_DATA -> gravitational anomaly mapped",
    "SHIELD_GRID -> phase shift detected",
    "SECURITY -> unauthorized access attempt",
]

class TerminalLog(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)

        self.terminal = QTextEdit(self)
        self.terminal.setReadOnly(True)
        self.terminal.setStyleSheet(f"""
            background-color: rgb({Theme.background.red()}, {Theme.background.green()}, {Theme.background.blue()});
            color: rgb({Theme.foreground.red()}, {Theme.foreground.green()}, {Theme.foreground.blue()});
            border: none;
        """)
        font = QFont("Courier", 10)
        self.terminal.setFont(font)

        # Set size policy to expanding
        self.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        self.terminal.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)

        # Add a layout and put the QTextEdit inside
        layout = QVBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.addWidget(self.terminal)

        self.timer = QTimer()
        self.timer.timeout.connect(self.add_line)
        self.set_random_timer_interval()

    def set_random_timer_interval(self):
        # Set timer interval to a random value between 400ms and 2200ms
        interval = random.randint(400, 2200)
        self.timer.start(interval)

    def add_line(self):
        timestamp = time.strftime("%H:%M:%S")
        message = random.choice(TERMINAL_MESSAGES)
        self.terminal.append(f"[{timestamp}] {message}")

        # Limit buffer size
        max_lines = 100
        if self.terminal.document().blockCount() > max_lines:
            cursor = self.terminal.textCursor()
            cursor.movePosition(QTextCursor.MoveOperation.Start)
            cursor.select(QTextCursor.SelectionType.LineUnderCursor)
            cursor.removeSelectedText()
            cursor.deleteChar()

        # Set a new random timer interval for the next line
        self.set_random_timer_interval()
