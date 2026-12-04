// Station layouts on a 12 x 8 grid: [widget, col, row, width, height, title, argument]
import { viewscreen } from './widgets/view.js';
import { radar } from './widgets/radar.js';
import { sysmap, groundtrack, terrain } from './widgets/maps.js';
import { chart, hero, readouts, arc, bars, adi, annun, lights, scope, waterfall, spectro, sequence, ftl } from './widgets/instruments.js';
import { schematic, crew, target, log, decoder } from './widgets/systems.js';

export const STATIONS = {
  bridge: { name: 'Bridge', blurb: 'Command overview: forward view, proximity radar, flight data and the ship’s log.', p: [
    [viewscreen, 0, 0, 7, 5, 'Forward view'], [radar, 7, 0, 5, 5, 'Proximity'],
    [log, 0, 5, 4, 3, 'Ship log'], [hero, 4, 5, 3, 3, 'Velocity', ['speed', ['accel', 'dv']]],
    [annun, 7, 5, 3, 3, 'Caution & warning'], [readouts, 10, 5, 2, 3, 'Status', ['shield', 'hull', 'rxTh', 'co2']],
  ] },
  helm: { name: 'Helm', blurb: 'The big screen. Viewscreen with flight director, attitude and the current sequence.', p: [
    [viewscreen, 0, 0, 9, 6, 'Forward view'], [adi, 9, 0, 3, 3, 'Attitude'], [hero, 9, 3, 3, 3, 'Velocity', ['speed', ['dist', 'eta']]],
    [sequence, 0, 6, 5, 2, 'Sequence'], [readouts, 5, 6, 4, 2, 'Drive', ['thrust', 'chamber', 'gload']], [radar, 9, 6, 3, 2, 'Proximity'],
  ] },
  eng: { name: 'Engineering', blurb: 'Reactor, coolant loop and power distribution, with the faults that come with them.', p: [
    [chart, 0, 0, 5, 3, 'Reactor', ['rxTh', 'rxEl']], [schematic, 5, 0, 7, 4, 'Power distribution'],
    [arc, 0, 3, 3, 3, 'First wall', 'wallT'], [bars, 3, 3, 2, 3, 'Coolant', ['pumpA', 'pumpB']],
    [readouts, 5, 4, 3, 4, 'Fusion core', ['plasmaT', 'field', 'flux', 'fuel', 'he3', 'coolOut']],
    [annun, 8, 4, 4, 2, 'Caution & warning'], [lights, 8, 6, 4, 2, 'Bus matrix'], [log, 0, 6, 5, 2, 'Ship log'],
  ] },
  nav: { name: 'Navigation', blurb: 'System map, transfer track, range, ETA and the propellant budget.', p: [
    [sysmap, 0, 0, 7, 5, 'System map'], [groundtrack, 7, 0, 5, 3, 'Ground track'], [ftl, 7, 3, 2, 2, 'Jump drive'], [sequence, 9, 3, 3, 2, 'Sequence'],
    [hero, 0, 5, 3, 3, 'Velocity', ['speed', ['accel']]], [readouts, 3, 5, 3, 3, 'Trajectory', ['dist', 'eta', 'dv', 'prop', 'starAU']],
    [chart, 6, 5, 3, 3, 'Velocity', 'speed'], [log, 9, 5, 3, 3, 'Ship log'],
  ] },
  science: { name: 'Science', blurb: 'Surface scanner, ground track, spectrometer and the radiation environment.', p: [
    [terrain, 0, 0, 7, 4, 'Surface scanner'], [groundtrack, 7, 0, 5, 4, 'Ground track'],
    [spectro, 0, 4, 4, 4, 'Spectrometer'], [readouts, 4, 4, 3, 4, 'Survey', ['alt', 'cov', 'tSun', 'tShade', 'dose']],
    [chart, 7, 4, 5, 2, 'Radiation', 'rad'], [log, 7, 6, 5, 2, 'Ship log'],
  ] },
  comms: { name: 'Comms', blurb: 'Spectrogram, demodulator, link budget and incoming traffic from the relay.', p: [
    [waterfall, 0, 0, 7, 5, 'Spectrogram'], [scope, 7, 0, 5, 2, 'Demodulator'],
    [readouts, 7, 2, 5, 3, 'Link budget', ['dbm', 'snr', 'rate', 'lt', 'doppler']],
    [decoder, 0, 5, 5, 3, 'Decoder'], [chart, 5, 5, 3, 3, 'Signal', 'snr'], [log, 8, 5, 4, 3, 'Ship log'],
  ] },
  tactical: { name: 'Tactical', blurb: 'Big radar, target analysis, shields and defensive status.', p: [
    [radar, 0, 0, 6, 8, 'Proximity'], [target, 6, 0, 6, 4, 'Target analysis'],
    [arc, 6, 4, 3, 4, 'Shields', 'shield'], [readouts, 9, 4, 3, 2, 'Defence', ['emitT', 'shFreq', 'hull']], [log, 9, 6, 3, 2, 'Ship log'],
  ] },
  life: { name: 'Life support', blurb: 'Crew vitals, cabin atmosphere and the scrubber cycle.', p: [
    [crew, 0, 0, 7, 5, 'Crew vitals'], [chart, 7, 0, 5, 3, 'CO₂ scrubber', 'co2'], [chart, 7, 3, 5, 2, 'O₂ partial', 'o2'],
    [readouts, 0, 5, 3, 3, 'Atmosphere', ['press', 'cabT', 'hum', 'rad']], [chart, 3, 5, 4, 3, 'Radiation', 'rad'], [annun, 7, 5, 5, 3, 'Caution & warning'],
  ] },
};
// helm hero extras are passed as [key, extras]
export const STATION_KEYS = Object.keys(STATIONS);
