// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { programarDespegue } from '../components/rediseno/despegue/sonido';
import { FIN } from '../components/rediseno/despegue/tiempos';
import { DURACION, programarOvni } from '../components/rediseno/guionOvni';
import { guardarSonido, reproducir } from './audio';

// AudioContext mínimo que anota lo que se programa.
function crearContexto(registro) {
  const parametro = () => ({
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    setTargetAtTime(valor) { registro.volumen.push(valor); },
  });
  const nodo = extra => ({ connect: destino => destino, ...extra });
  const fuente = extra => nodo({ start: t => registro.inicios.push(t), stop: t => registro.finales.push(t), ...extra });
  return class {
    currentTime = 0;
    sampleRate = 100;
    state = 'running';
    destination = nodo();
    createGain = () => nodo({ gain: parametro() });
    createOscillator = () => fuente({ frequency: parametro() });
    createBiquadFilter = () => nodo({ frequency: parametro() });
    createBufferSource = () => fuente();
    createBuffer = (_, largo) => ({ getChannelData: () => new Float32Array(largo) });
    close = () => { this.state = 'closed'; registro.cerrado += 1; };
  };
}

const registroVacio = () => ({ inicios: [], finales: [], volumen: [], cerrado: 0 });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('reproducir', () => {
  test.each([
    ['el despegue', programarDespegue, FIN, 10], // 3 avisos, despegue, motor, 2 de la separación y 3 notas
    ['el ovni', programarOvni, DURACION, 8], // nave, su grave y rayo, cada uno con vibrato, y 2 notas
  ])('%s cabe en su animación, respeta la espera y libera el audio', (_, programar, dura, fuentes) => {
    const registro = registroVacio();
    vi.stubGlobal('AudioContext', crearContexto(registro));
    const sonido = reproducir(programar, 2);
    expect(registro.inicios).toHaveLength(fuentes);
    expect(Math.min(...registro.inicios)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...registro.finales)).toBeLessThanOrEqual(2 + dura + 0.1);

    sonido.activar(false);
    expect(registro.volumen).toEqual([0]);
    sonido.detener();
    sonido.detener();
    expect(registro.cerrado).toBe(1);
  });

  test('si el alumno lo silenció, empieza en silencio', () => {
    guardarSonido(false);
    let maestro;
    vi.stubGlobal('AudioContext', crearContexto(registroVacio()));
    reproducir((ctx, destino) => { maestro = destino; });
    expect(maestro.gain.value).toBe(0);
  });

  test('sin Web Audio no falla', () => {
    vi.stubGlobal('AudioContext', undefined);
    const sonido = reproducir(programarOvni);
    expect(() => { sonido.activar(false); sonido.detener(); }).not.toThrow();
  });
});
