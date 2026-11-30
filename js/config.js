// Constantes de la aplicación. Cambia aquí la jornada o el nombre de la clave de almacenamiento.
export const CONFIG = {
  workMinutes: 450,   // 7h 30min de trabajo efectivo por jornada
  breakMinutes: 30,   // descanso por jornada
  storageKey: 'fichajes:v1',
};

// Tipos de fichaje: etiqueta visible y texto del formato compatible.
export const TYPES = {
  in:          { label: 'Entrada',         txt: 'ENTRADA' },
  out:         { label: 'Salida',          txt: 'SALIDA' },
  break_start: { label: 'Inicio descanso', txt: 'INICIO DESCANSO' },
  break_end:   { label: 'Fin descanso',    txt: 'FIN DESCANSO' },
};
