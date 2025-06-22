# core.py

import time
import math
import random
from noise import pnoise1

class CoreValue:
    def __init__(self, name, min_val, max_val, units="", freq=0.2, noise_scale=1.0, digits=1):
        self.name = name
        self.min_val = min_val
        self.max_val = max_val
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
        ranged = self.min_val + normalized * (self.max_val - self.min_val)
        return round(ranged, self.digits)

    def get_str(self):
        return f"{self.get()} {self.units}".strip()


class Core:
    def __init__(self):
        self.values = {
            "engine_temp": CoreValue("Engine Temperature", 300, 1100, "K", freq=0.1, noise_scale=0.5, digits=1),
            "fusion_core_output": CoreValue("Fusion Core Output", 20, 150, "MW", freq=0.05, noise_scale=0.5, digits=1),
            "plasma_pressure": CoreValue("Plasma Pressure", 50, 300, "kPa", freq=0.15, noise_scale=0.5, digits=1),
            "coolant_level": CoreValue("Coolant Level", 0, 100, "%", freq=0.03, noise_scale=0.5, digits=1),
            "fuel_cell_a": CoreValue("Fuel Cell A Charge", 0, 100, "%", freq=0.02, noise_scale=0.5, digits=1),
            "fuel_cell_b": CoreValue("Fuel Cell B Charge", 0, 100, "%", freq=0.025, noise_scale=0.5, digits=1),
            "thruster_temp": CoreValue("Thruster Temp", 250, 800, "K", freq=0.12, noise_scale=0.5, digits=1),
            "reactor_status": CoreValue("Reactor Status", 0, 1, "", freq=0.005, digits=0),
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
