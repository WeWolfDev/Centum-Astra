// Guion del despegue, en segundos. Lo comparten la animación y el sonido. La
// apertura y el cierre van aparte: el tiempo 0 es cuando empieza la cuenta.
export const APERTURA = 0.9; // el recuadro del resultado crece hasta ser el cielo
export const CIERRE = 0.7; // y se encoge de regreso

export const CUENTA = 0.9; // cada número: 3, 2, 1
export const IGNICION = CUENTA * 3;
export const ASCENSO = IGNICION + 0.8;
export const SEPARACION = ASCENSO + 3.4; // caen los propulsores laterales
export const ESPACIO = SEPARACION + 1; // la cámara se aleja
export const SALIDA = ESPACIO + 2; // el cohete se va
export const ESTRELLA = SALIDA + 1;
export const FIN = ESTRELLA + 2.2;
