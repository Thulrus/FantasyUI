# core.py

import time
import math
import random
from noise import pnoise1

class CoreValue:
    def __init__(self, name, min_val, max_val, min_variety=None, max_variety=None, units="", freq=0.2, noise_scale=1.0, digits=1):
        self.name = name
        self.min_val = min_val
        self.max_val = max_val
        if min_variety is None:
            min_variety = min_val
        if max_variety is None:
            max_variety = max_val
        self.min_variety = min_variety
        self.max_variety = max_variety
        self.units = units
        self.freq = freq  # affects speed of change
        self.noise_scale = noise_scale  # how much noise
        self.digits = digits
        self._offset = random.uniform(0, 1000)
        self._start_time = time.time()  # in __init__

    def get(self, t=None):
        if t is None:
            t = time.time()
        dt = t - self._start_time  # <-- use delta time
        n = pnoise1(self._offset + dt * self.freq * self.noise_scale)
        normalized = (n + 1) / 2  # from [-1, 1] -> [0, 1]
        ranged = self.min_variety + normalized * (self.max_variety - self.min_variety)
        return round(ranged, self.digits)

    def get_str(self):
        return f"{self.get()} {self.units}".strip()


class Core:
    def __init__(self):
        self.values = {
            "engine_temp": CoreValue("Engine Temperature", 300, 1100, min_variety=900, max_variety=1000, units="K", freq=0.1, noise_scale=0.5, digits=1),
            "fusion_core_output": CoreValue("Fusion Core Output", 20, 150, min_variety=110, max_variety=140, units="MW", freq=0.05, noise_scale=0.5, digits=1),
            "plasma_pressure": CoreValue("Plasma Pressure", 50, 300, min_variety=100, max_variety=200, units="kPa", freq=0.15, noise_scale=0.5, digits=1),
            "coolant_flow": CoreValue("Coolant Flow", 0, 100, min_variety=20, max_variety=80, units="%", freq=0.03, noise_scale=0.5, digits=1),
            "fuel_cell_a": CoreValue("Fuel Cell A Charge", 0, 100, min_variety=30, max_variety=70, units="%", freq=0.02, noise_scale=0.5, digits=1),
            "fuel_cell_b": CoreValue("Fuel Cell B Charge", 0, 100, min_variety=30, max_variety=70, units="%", freq=0.025, noise_scale=0.5, digits=1),
            "thruster_temp": CoreValue("Thruster Temp", 250, 800, min_variety=300, max_variety=700, units="K", freq=0.12, noise_scale=0.5, digits=1),
            "reactor_status": CoreValue("Reactor Status", 0, 1, min_variety=0, max_variety=1, units="", freq=0.005, digits=0),
            "signal_strength": CoreValue("Signal Strength", 0, 100, min_variety=30, max_variety=70, units="%", freq=0.02, noise_scale=0.5, digits=1),
        }

    def get(self, key):
        return self.values[key].get()

    def get_str(self, key):
        return self.values[key].get_str()

    def all(self):
        return {k: v.get() for k, v in self.values.items()}

    def all_str(self):
        return {k: v.get_str() for k, v in self.values.items()}

# Singleton instance
core = Core()
