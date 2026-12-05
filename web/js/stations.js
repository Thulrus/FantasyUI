// Station layouts. Each station has one hand-made layout per screen class; the window's size picks the class.
// A layout entry is [widget, col, row, width, height, title, argument] on that class's grid.
import { viewscreen } from './widgets/view.js';
import { radar } from './widgets/radar.js';
import { sysmap, groundtrack, terrain } from './widgets/maps.js';
import { chart, hero, readouts, arc, bars, adi, annun, lights, scope, waterfall, spectro, sequence, ftl } from './widgets/instruments.js';
import { schematic, crew, target, log, decoder } from './widgets/systems.js';

// Screen classes. cols x rows is the grid; u is [width, height] in units the screen is divided into
// (the unit sets text and line size; whichever side gives the smaller unit wins).
export const LAYOUTS = {
  tall: { cols: 6, rows: 12, u: [63, 112], name: 'Portrait' },
  compact: { cols: 12, rows: 6, u: [84, 42], name: 'Compact' },
  standard: { cols: 12, rows: 8, u: [112, 63], name: 'Standard' },
  large: { cols: 16, rows: 10, u: [150, 84], name: 'Large' },
  wide: { cols: 18, rows: 8, u: [150, 63], name: 'Wide' },
  ultra: { cols: 24, rows: 8, u: [224, 63], name: 'Super-wide' },
};

// Pick a screen class from the window's size in CSS pixels.
export function pickLayout(w, h) {
  const a = w / h;
  if (a < 0.95) return 'tall';
  if (h < 560 || w < 760) return 'compact';
  if (a >= 2.9) return 'ultra';
  if (a >= 2.05) return 'wide';
  if (w >= 2400 && h >= 1600) return 'large';
  return 'standard';
}

const LOG = [log, 'Ship log'], CW = [annun, 'Caution & warning'];
const at = ([fn, title], x, y, w, h, arg) => [fn, x, y, w, h, title, arg];

export const STATIONS = {
  bridge: { name: 'Bridge', blurb: 'Command overview: forward view, proximity radar, flight data and the ship’s log.', layouts: {
    standard: [
      [viewscreen, 0, 0, 7, 5, 'Forward view'], [radar, 7, 0, 5, 5, 'Proximity'],
      at(LOG, 0, 5, 4, 3), [hero, 4, 5, 3, 3, 'Velocity', ['speed', ['accel', 'dv']]],
      at(CW, 7, 5, 3, 3), [readouts, 10, 5, 2, 3, 'Status', ['shield', 'hull', 'rxTh', 'co2']],
    ],
    tall: [
      [viewscreen, 0, 0, 6, 4, 'Forward view'], [radar, 0, 4, 6, 4, 'Proximity'],
      [hero, 0, 8, 3, 2, 'Velocity', ['speed', ['accel']]], [readouts, 3, 8, 3, 2, 'Status', ['shield', 'hull', 'co2']],
      at(LOG, 0, 10, 6, 2),
    ],
    compact: [
      [viewscreen, 0, 0, 7, 6, 'Forward view'], [radar, 7, 0, 5, 4, 'Proximity'], [hero, 7, 4, 5, 2, 'Velocity', 'speed'],
    ],
    large: [
      [viewscreen, 0, 0, 9, 6, 'Forward view'], [radar, 9, 0, 7, 6, 'Proximity'],
      at(LOG, 0, 6, 5, 4), [hero, 5, 6, 3, 4, 'Velocity', ['speed', ['accel', 'dv']]], [adi, 8, 6, 3, 4, 'Attitude'],
      at(CW, 11, 6, 3, 4), [readouts, 14, 6, 2, 4, 'Status', ['shield', 'hull', 'rxTh', 'co2']],
    ],
    wide: [
      [viewscreen, 0, 0, 10, 5, 'Forward view'], [radar, 10, 0, 5, 5, 'Proximity'], [adi, 15, 0, 3, 5, 'Attitude'],
      at(LOG, 0, 5, 5, 3), [hero, 5, 5, 3, 3, 'Velocity', ['speed', ['accel', 'dv']]], at(CW, 8, 5, 4, 3),
      [readouts, 12, 5, 3, 3, 'Status', ['shield', 'hull', 'rxTh', 'co2']], [sequence, 15, 5, 3, 3, 'Sequence'],
    ],
    ultra: [
      [viewscreen, 0, 0, 10, 5, 'Forward view'], [radar, 10, 0, 6, 5, 'Proximity'], [adi, 16, 0, 4, 5, 'Attitude'],
      [readouts, 20, 0, 4, 5, 'Status', ['shield', 'hull', 'rxTh', 'co2', 'batt']],
      at(LOG, 0, 5, 6, 3), [hero, 6, 5, 4, 3, 'Velocity', ['speed', ['accel', 'dv']]], [sequence, 10, 5, 4, 3, 'Sequence'],
      at(CW, 14, 5, 6, 3), [chart, 20, 5, 4, 3, 'Velocity', 'speed'],
    ],
  } },
  helm: { name: 'Helm', blurb: 'The big screen. Viewscreen with flight director, attitude and the current sequence.', layouts: {
    standard: [
      [viewscreen, 0, 0, 9, 6, 'Forward view'], [adi, 9, 0, 3, 3, 'Attitude'], [hero, 9, 3, 3, 3, 'Velocity', ['speed', ['dist', 'eta']]],
      [sequence, 0, 6, 5, 2, 'Sequence'], [readouts, 5, 6, 4, 2, 'Drive', ['thrust', 'chamber', 'gload']], [radar, 9, 6, 3, 2, 'Proximity'],
    ],
    tall: [
      [viewscreen, 0, 0, 6, 5, 'Forward view'], [adi, 0, 5, 3, 3, 'Attitude'], [hero, 3, 5, 3, 3, 'Velocity', ['speed', ['eta']]],
      [sequence, 0, 8, 6, 2, 'Sequence'], [readouts, 0, 10, 6, 2, 'Drive', ['thrust', 'chamber', 'gload']],
    ],
    compact: [
      [viewscreen, 0, 0, 8, 6, 'Forward view'], [adi, 8, 0, 4, 3, 'Attitude'], [hero, 8, 3, 4, 3, 'Velocity', ['speed', ['dist']]],
    ],
    large: [
      [viewscreen, 0, 0, 11, 7, 'Forward view'], [adi, 11, 0, 5, 4, 'Attitude'], [hero, 11, 4, 5, 3, 'Velocity', ['speed', ['dist', 'eta']]],
      [sequence, 0, 7, 5, 3, 'Sequence'], [readouts, 5, 7, 4, 3, 'Drive', ['thrust', 'chamber', 'gload']],
      [readouts, 9, 7, 3, 3, 'RCS', ['rateH', 'rcs', 'pulses']], [radar, 12, 7, 4, 3, 'Proximity'],
    ],
    wide: [
      [viewscreen, 0, 0, 12, 6, 'Forward view'], [adi, 12, 0, 3, 3, 'Attitude'], [radar, 15, 0, 3, 3, 'Proximity'],
      [hero, 12, 3, 3, 3, 'Velocity', ['speed', ['dist', 'eta']]], [readouts, 15, 3, 3, 3, 'RCS', ['rateH', 'rcs', 'pulses']],
      [sequence, 0, 6, 6, 2, 'Sequence'], [readouts, 6, 6, 6, 2, 'Drive', ['thrust', 'chamber', 'gload']], [chart, 12, 6, 6, 2, 'Thrust', 'thrust'],
    ],
    ultra: [
      [viewscreen, 0, 0, 14, 6, 'Forward view'], [adi, 14, 0, 5, 4, 'Attitude'], [hero, 19, 0, 5, 4, 'Velocity', ['speed', ['dist', 'eta']]],
      [radar, 14, 4, 5, 4, 'Proximity'], [readouts, 19, 4, 5, 4, 'RCS', ['rateH', 'rcs', 'pulses', 'gload']],
      [sequence, 0, 6, 7, 2, 'Sequence'], [readouts, 7, 6, 7, 2, 'Drive', ['thrust', 'chamber', 'isp']],
    ],
  } },
  eng: { name: 'Engineering', blurb: 'Reactor, coolant loop and power distribution, with the faults that come with them.', layouts: {
    standard: [
      [chart, 0, 0, 5, 3, 'Reactor', ['rxTh', 'rxEl']], [schematic, 5, 0, 7, 4, 'Power distribution'],
      [arc, 0, 3, 3, 3, 'First wall', 'wallT'], [bars, 3, 3, 2, 3, 'Coolant', ['pumpA', 'pumpB']],
      [readouts, 5, 4, 3, 4, 'Fusion core', ['plasmaT', 'field', 'flux', 'fuel', 'he3', 'coolOut']],
      at(CW, 8, 4, 4, 2), [lights, 8, 6, 4, 2, 'Bus matrix'], at(LOG, 0, 6, 5, 2),
    ],
    tall: [
      [schematic, 0, 0, 6, 3, 'Power distribution'], [chart, 0, 3, 6, 2, 'Reactor', ['rxTh', 'rxEl']],
      [arc, 0, 5, 3, 3, 'First wall', 'wallT'], [bars, 3, 5, 3, 3, 'Coolant', ['pumpA', 'pumpB']],
      [readouts, 0, 8, 6, 2, 'Fusion core', ['plasmaT', 'field', 'coolOut']], at(CW, 0, 10, 6, 2),
    ],
    compact: [
      [schematic, 0, 0, 7, 3, 'Power distribution'], [chart, 0, 3, 4, 3, 'Reactor', ['rxTh', 'rxEl']], [arc, 4, 3, 3, 3, 'First wall', 'wallT'],
      [readouts, 7, 0, 5, 6, 'Fusion core', ['plasmaT', 'field', 'flux', 'fuel', 'coolOut']],
    ],
    large: [
      [chart, 0, 0, 6, 4, 'Reactor', ['rxTh', 'rxEl']], [schematic, 6, 0, 10, 5, 'Power distribution'],
      [arc, 0, 4, 3, 3, 'First wall', 'wallT'], [bars, 3, 4, 3, 3, 'Coolant', ['pumpA', 'pumpB']], at(LOG, 0, 7, 6, 3),
      [readouts, 6, 5, 4, 5, 'Fusion core', ['plasmaT', 'field', 'flux', 'fuel', 'he3', 'coolOut']],
      [readouts, 10, 5, 3, 2, 'Coolant loop', ['coolIn', 'flow', 'radT']], [readouts, 13, 5, 3, 2, 'Main bus', ['volts', 'load', 'batt']],
      at(CW, 10, 7, 3, 3), [lights, 13, 7, 3, 3, 'Bus matrix'],
    ],
    wide: [
      [chart, 0, 0, 5, 3, 'Reactor', ['rxTh', 'rxEl']], [schematic, 5, 0, 9, 4, 'Power distribution'],
      [readouts, 14, 0, 4, 4, 'Coolant loop', ['coolIn', 'coolOut', 'flow', 'radT']],
      [arc, 0, 3, 3, 3, 'First wall', 'wallT'], [bars, 3, 3, 2, 3, 'Coolant', ['pumpA', 'pumpB']], at(LOG, 0, 6, 5, 2),
      [readouts, 5, 4, 3, 4, 'Fusion core', ['plasmaT', 'field', 'flux', 'fuel', 'he3', 'coolOut']],
      at(CW, 8, 4, 5, 2), [lights, 8, 6, 5, 2, 'Bus matrix'], [readouts, 13, 4, 5, 4, 'Main bus', ['volts', 'load', 'batt', 'battMWh']],
    ],
    ultra: [
      [chart, 0, 0, 6, 3, 'Reactor', ['rxTh', 'rxEl']], [schematic, 6, 0, 12, 4, 'Power distribution'],
      [readouts, 18, 0, 6, 4, 'Coolant loop', ['coolIn', 'coolOut', 'flow', 'radT']],
      [arc, 0, 3, 3, 3, 'First wall', 'wallT'], [bars, 3, 3, 3, 3, 'Coolant', ['pumpA', 'pumpB']], at(LOG, 0, 6, 6, 2),
      [readouts, 6, 4, 4, 4, 'Fusion core', ['plasmaT', 'field', 'flux', 'fuel', 'he3', 'coolOut']],
      at(CW, 10, 4, 6, 2), [lights, 10, 6, 6, 2, 'Bus matrix'],
      [readouts, 16, 4, 4, 4, 'Main bus', ['volts', 'load', 'batt', 'battMWh']], [chart, 20, 4, 4, 4, 'Bus load', 'load'],
    ],
  } },
  nav: { name: 'Navigation', blurb: 'System map, transfer track, range, ETA and the propellant budget.', layouts: {
    standard: [
      [sysmap, 0, 0, 7, 5, 'System map'], [groundtrack, 7, 0, 5, 3, 'Ground track'], [ftl, 7, 3, 2, 2, 'Jump drive'], [sequence, 9, 3, 3, 2, 'Sequence'],
      [hero, 0, 5, 3, 3, 'Velocity', ['speed', ['accel']]], [readouts, 3, 5, 3, 3, 'Trajectory', ['dist', 'eta', 'dv', 'prop', 'starAU']],
      [chart, 6, 5, 3, 3, 'Velocity', 'speed'], at(LOG, 9, 5, 3, 3),
    ],
    tall: [
      [sysmap, 0, 0, 6, 5, 'System map'], [groundtrack, 0, 5, 6, 3, 'Ground track'],
      [hero, 0, 8, 3, 2, 'Velocity', 'speed'], [readouts, 3, 8, 3, 2, 'Trajectory', ['dist', 'eta', 'dv']],
      [sequence, 0, 10, 6, 2, 'Sequence'],
    ],
    compact: [
      [sysmap, 0, 0, 7, 6, 'System map'], [groundtrack, 7, 0, 5, 3, 'Ground track'], [readouts, 7, 3, 5, 3, 'Trajectory', ['speed', 'dist', 'eta']],
    ],
    large: [
      [sysmap, 0, 0, 9, 6, 'System map'], [groundtrack, 9, 0, 7, 4, 'Ground track'], [ftl, 9, 4, 3, 2, 'Jump drive'], [sequence, 12, 4, 4, 2, 'Sequence'],
      [hero, 0, 6, 3, 4, 'Velocity', ['speed', ['accel']]], [readouts, 3, 6, 3, 4, 'Trajectory', ['dist', 'eta', 'dv', 'prop', 'starAU']],
      [chart, 6, 6, 4, 4, 'Velocity', 'speed'], [readouts, 10, 6, 2, 4, 'Attitude', ['hdg', 'pitch', 'roll']], at(LOG, 12, 6, 4, 4),
    ],
    wide: [
      [sysmap, 0, 0, 8, 5, 'System map'], [groundtrack, 8, 0, 6, 3, 'Ground track'], [ftl, 8, 3, 3, 2, 'Jump drive'], [sequence, 11, 3, 3, 2, 'Sequence'],
      [readouts, 14, 0, 4, 5, 'Attitude & mass', ['hdg', 'pitch', 'roll', 'mass', 'isp']],
      [hero, 0, 5, 3, 3, 'Velocity', ['speed', ['accel']]], [readouts, 3, 5, 3, 3, 'Trajectory', ['dist', 'eta', 'dv', 'prop', 'starAU']],
      [chart, 6, 5, 4, 3, 'Velocity', 'speed'], [chart, 10, 5, 4, 3, 'Propellant', 'prop'], at(LOG, 14, 5, 4, 3),
    ],
    ultra: [
      [sysmap, 0, 0, 9, 5, 'System map'], [groundtrack, 9, 0, 7, 3, 'Ground track'], [ftl, 9, 3, 3, 2, 'Jump drive'], [sequence, 12, 3, 4, 2, 'Sequence'],
      [readouts, 16, 0, 4, 5, 'Attitude & mass', ['hdg', 'pitch', 'roll', 'mass', 'isp']], [chart, 20, 0, 4, 5, 'Propellant', 'prop'],
      [hero, 0, 5, 4, 3, 'Velocity', ['speed', ['accel']]], [readouts, 4, 5, 4, 3, 'Trajectory', ['dist', 'eta', 'dv', 'prop', 'starAU']],
      [chart, 8, 5, 6, 3, 'Velocity', 'speed'], [chart, 14, 5, 4, 3, 'Range to target', 'dist'], at(LOG, 18, 5, 6, 3),
    ],
  } },
  science: { name: 'Science', blurb: 'Surface scanner, ground track, spectrometer and the radiation environment.', layouts: {
    standard: [
      [terrain, 0, 0, 7, 4, 'Surface scanner'], [groundtrack, 7, 0, 5, 4, 'Ground track'],
      [spectro, 0, 4, 4, 4, 'Spectrometer'], [readouts, 4, 4, 3, 4, 'Survey', ['alt', 'cov', 'tSun', 'tShade', 'dose']],
      [chart, 7, 4, 5, 2, 'Radiation', 'rad'], at(LOG, 7, 6, 5, 2),
    ],
    tall: [
      [terrain, 0, 0, 6, 4, 'Surface scanner'], [groundtrack, 0, 4, 6, 3, 'Ground track'], [spectro, 0, 7, 6, 2, 'Spectrometer'],
      [readouts, 0, 9, 3, 3, 'Survey', ['alt', 'cov', 'dose']], [chart, 3, 9, 3, 3, 'Radiation', 'rad'],
    ],
    compact: [
      [terrain, 0, 0, 7, 6, 'Surface scanner'], [groundtrack, 7, 0, 5, 3, 'Ground track'], [readouts, 7, 3, 5, 3, 'Survey', ['alt', 'cov', 'dose']],
    ],
    large: [
      [terrain, 0, 0, 9, 5, 'Surface scanner'], [groundtrack, 9, 0, 7, 5, 'Ground track'],
      [spectro, 0, 5, 5, 5, 'Spectrometer'], [readouts, 5, 5, 4, 5, 'Survey', ['alt', 'cov', 'tSun', 'tShade', 'dose']],
      [chart, 9, 5, 4, 3, 'Radiation', 'rad'], [chart, 13, 5, 3, 3, 'Altitude', 'alt'], at(LOG, 9, 8, 7, 2),
    ],
    wide: [
      [terrain, 0, 0, 8, 4, 'Surface scanner'], [groundtrack, 8, 0, 6, 4, 'Ground track'],
      [readouts, 14, 0, 4, 4, 'Survey', ['alt', 'cov', 'tSun', 'tShade', 'dose']],
      [spectro, 0, 4, 5, 4, 'Spectrometer'], [chart, 5, 4, 4, 2, 'Radiation', 'rad'], [chart, 5, 6, 4, 2, 'Altitude', 'alt'],
      at(LOG, 9, 4, 5, 4), at(CW, 14, 4, 4, 4),
    ],
    ultra: [
      [terrain, 0, 0, 9, 5, 'Surface scanner'], [groundtrack, 9, 0, 7, 5, 'Ground track'], [spectro, 16, 0, 8, 5, 'Spectrometer'],
      [readouts, 0, 5, 4, 3, 'Survey', ['alt', 'cov', 'tSun', 'tShade', 'dose']], [chart, 4, 5, 5, 3, 'Radiation', 'rad'],
      [chart, 9, 5, 5, 3, 'Altitude', 'alt'], at(CW, 14, 5, 5, 3), at(LOG, 19, 5, 5, 3),
    ],
  } },
  comms: { name: 'Comms', blurb: 'Spectrogram, demodulator, link budget and incoming traffic from the relay.', layouts: {
    standard: [
      [waterfall, 0, 0, 7, 5, 'Spectrogram'], [scope, 7, 0, 5, 2, 'Demodulator'],
      [readouts, 7, 2, 5, 3, 'Link budget', ['dbm', 'snr', 'rate', 'lt', 'doppler']],
      [decoder, 0, 5, 5, 3, 'Decoder'], [chart, 5, 5, 3, 3, 'Signal', 'snr'], at(LOG, 8, 5, 4, 3),
    ],
    tall: [
      [waterfall, 0, 0, 6, 4, 'Spectrogram'], [scope, 0, 4, 6, 2, 'Demodulator'],
      [readouts, 0, 6, 6, 3, 'Link budget', ['dbm', 'snr', 'rate', 'doppler']], [decoder, 0, 9, 6, 3, 'Decoder'],
    ],
    compact: [
      [waterfall, 0, 0, 7, 6, 'Spectrogram'], [scope, 7, 0, 5, 2, 'Demodulator'], [readouts, 7, 2, 5, 4, 'Link budget', ['dbm', 'snr', 'rate', 'lt']],
    ],
    large: [
      [waterfall, 0, 0, 10, 6, 'Spectrogram'], [scope, 10, 0, 6, 3, 'Demodulator'],
      [readouts, 10, 3, 6, 3, 'Link budget', ['dbm', 'snr', 'rate', 'lt', 'doppler']],
      [decoder, 0, 6, 6, 4, 'Decoder'], [chart, 6, 6, 4, 4, 'Signal', 'snr'], [chart, 10, 6, 3, 4, 'Doppler', 'doppler'], at(LOG, 13, 6, 3, 4),
    ],
    wide: [
      [waterfall, 0, 0, 9, 5, 'Spectrogram'], [scope, 9, 0, 5, 2, 'Demodulator'],
      [readouts, 9, 2, 5, 3, 'Link budget', ['dbm', 'snr', 'rate', 'lt', 'doppler']], [chart, 14, 0, 4, 5, 'Doppler', 'doppler'],
      [decoder, 0, 5, 6, 3, 'Decoder'], [chart, 6, 5, 4, 3, 'Signal', 'snr'], at(LOG, 10, 5, 4, 3), at(CW, 14, 5, 4, 3),
    ],
    ultra: [
      [waterfall, 0, 0, 10, 5, 'Spectrogram'], [scope, 10, 0, 7, 2, 'Demodulator'],
      [readouts, 10, 2, 7, 3, 'Link budget', ['dbm', 'snr', 'rate', 'lt', 'doppler']], [decoder, 17, 0, 7, 5, 'Decoder'],
      [chart, 0, 5, 6, 3, 'Signal', 'snr'], [chart, 6, 5, 5, 3, 'Doppler', 'doppler'], at(CW, 11, 5, 6, 3), at(LOG, 17, 5, 7, 3),
    ],
  } },
  tactical: { name: 'Tactical', blurb: 'Big radar, target analysis, shields and defensive status.', layouts: {
    standard: [
      [radar, 0, 0, 6, 8, 'Proximity'], [target, 6, 0, 6, 4, 'Target analysis'],
      [arc, 6, 4, 3, 4, 'Shields', 'shield'], [readouts, 9, 4, 3, 2, 'Defence', ['emitT', 'shFreq', 'hull']], at(LOG, 9, 6, 3, 2),
    ],
    tall: [
      [radar, 0, 0, 6, 5, 'Proximity'], [target, 0, 5, 6, 3, 'Target analysis'],
      [arc, 0, 8, 3, 4, 'Shields', 'shield'], [readouts, 3, 8, 3, 4, 'Defence', ['emitT', 'shFreq', 'hull']],
    ],
    compact: [
      [radar, 0, 0, 6, 6, 'Proximity'], [target, 6, 0, 6, 3, 'Target analysis'],
      [arc, 6, 3, 3, 3, 'Shields', 'shield'], [readouts, 9, 3, 3, 3, 'Defence', ['emitT', 'shFreq', 'hull']],
    ],
    large: [
      [radar, 0, 0, 7, 10, 'Proximity'], [target, 7, 0, 9, 5, 'Target analysis'], [arc, 7, 5, 3, 5, 'Shields', 'shield'],
      [chart, 10, 5, 3, 3, 'Emitter', 'emitT'], [readouts, 13, 5, 3, 3, 'Defence', ['emitT', 'shFreq', 'hull']],
      at(CW, 10, 8, 3, 2), at(LOG, 13, 8, 3, 2),
    ],
    wide: [
      [radar, 0, 0, 7, 8, 'Proximity'], [target, 7, 0, 7, 4, 'Target analysis'], [chart, 14, 0, 4, 4, 'Emitter', 'emitT'],
      [arc, 7, 4, 3, 4, 'Shields', 'shield'], [readouts, 10, 4, 4, 2, 'Defence', ['emitT', 'shFreq', 'hull']], at(LOG, 10, 6, 4, 2),
      at(CW, 14, 4, 4, 4),
    ],
    ultra: [
      [radar, 0, 0, 8, 8, 'Proximity'], [target, 8, 0, 8, 4, 'Target analysis'], [arc, 16, 0, 4, 4, 'Shields', 'shield'],
      [chart, 20, 0, 4, 4, 'Shield strength', 'shield'], [readouts, 8, 4, 4, 4, 'Defence', ['emitT', 'shFreq', 'hull']],
      [chart, 12, 4, 4, 4, 'Emitter', 'emitT'], at(CW, 16, 4, 4, 4), at(LOG, 20, 4, 4, 4),
    ],
  } },
  life: { name: 'Life support', blurb: 'Crew vitals, cabin atmosphere and the scrubber cycle.', layouts: {
    standard: [
      [crew, 0, 0, 7, 5, 'Crew vitals'], [chart, 7, 0, 5, 3, 'CO₂ scrubber', 'co2'], [chart, 7, 3, 5, 2, 'O₂ partial', 'o2'],
      [readouts, 0, 5, 3, 3, 'Atmosphere', ['press', 'cabT', 'hum', 'rad']], [chart, 3, 5, 4, 3, 'Radiation', 'rad'], at(CW, 7, 5, 5, 3),
    ],
    tall: [
      [crew, 0, 0, 6, 4, 'Crew vitals'], [chart, 0, 4, 6, 2, 'CO₂ scrubber', 'co2'], [chart, 0, 6, 6, 2, 'O₂ partial', 'o2'],
      [readouts, 0, 8, 3, 4, 'Atmosphere', ['press', 'cabT', 'hum', 'rad']], at(CW, 3, 8, 3, 4),
    ],
    compact: [
      [crew, 0, 0, 7, 6, 'Crew vitals'], [chart, 7, 0, 5, 3, 'CO₂ scrubber', 'co2'], [readouts, 7, 3, 5, 3, 'Atmosphere', ['press', 'o2', 'cabT']],
    ],
    large: [
      [crew, 0, 0, 9, 6, 'Crew vitals'], [chart, 9, 0, 7, 3, 'CO₂ scrubber', 'co2'], [chart, 9, 3, 7, 3, 'O₂ partial', 'o2'],
      [readouts, 0, 6, 3, 4, 'Atmosphere', ['press', 'cabT', 'hum', 'rad']], [chart, 3, 6, 4, 4, 'Radiation', 'rad'],
      [chart, 7, 6, 3, 4, 'Humidity', 'hum'], at(CW, 10, 6, 6, 4),
    ],
    wide: [
      [crew, 0, 0, 9, 5, 'Crew vitals'], [chart, 9, 0, 5, 3, 'CO₂ scrubber', 'co2'], [chart, 9, 3, 5, 2, 'O₂ partial', 'o2'],
      [readouts, 14, 0, 4, 5, 'Atmosphere', ['press', 'cabT', 'hum', 'rad']],
      [chart, 0, 5, 5, 3, 'Radiation', 'rad'], [chart, 5, 5, 4, 3, 'Humidity', 'hum'], at(CW, 9, 5, 5, 3), at(LOG, 14, 5, 4, 3),
    ],
    ultra: [
      [crew, 0, 0, 10, 5, 'Crew vitals'], [chart, 10, 0, 7, 3, 'CO₂ scrubber', 'co2'], [chart, 10, 3, 7, 2, 'O₂ partial', 'o2'],
      [readouts, 17, 0, 7, 5, 'Atmosphere', ['press', 'o2', 'co2', 'cabT', 'hum']],
      [chart, 0, 5, 6, 3, 'Radiation', 'rad'], [chart, 6, 5, 5, 3, 'Humidity', 'hum'], [chart, 11, 5, 6, 3, 'Cabin temp', 'cabT'], at(CW, 17, 5, 7, 3),
    ],
  } },
};
// helm hero extras are passed as [key, extras]
export const STATION_KEYS = Object.keys(STATIONS);
