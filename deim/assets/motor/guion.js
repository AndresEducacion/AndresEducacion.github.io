// Todo lo que dice Cube. Está aparte para poder reescribirlo sin tocar nada más: cada momento tiene una lista de frases y salen en orden,
// una por ocasión. Cuando se acaban, se calla. Menos de 150 letras por frase.
// Reglas: se ríe de sí mismo, del proyecto y de los videojuegos, nunca de quien juega. Sin marcas de género para quien juega.
// Una broma nunca puede parecer un fallo real, y la explicación seria va siempre aparte (capitulos.js).
(root => {
  const GUION = {
    // Al llegar a un capítulo y al terminarlo
    c1: ['Anda, alguien ha abierto el proyecto. No toques nada. Bueno, sí: tócalo todo.'],
    c2: ['Me vas a dar voz. Piénsalo bien, que luego no hay quien me calle. Bueno, hay un botón.'],
    c3: ['Llevo desde el principio en el cero, cero, cero. Es como vivir en una rotonda.'],
    c4: ['¿Moverme? ¿Yo solo? Esto ya empieza a parecer un juego.'],
    c5: ['Dicen que en otros ordenadores soy más rápido. Aquí me conformo con llegar.'],
    c6: ['Te voy a contar un secreto de oficina: el código cree que manda.'],
    c7: ['Por fin un mando. Tranquilidad: yo pongo el cubo y tú, los reflejos.'],
    c8: ['Quiero ver qué hay fuera de plano. Seguro que hay catering.'],
    c9: ['Necesitamos obstáculos y no hay presupuesto. Se me ocurre a quién podemos copiar.'],
    c10: ['Monedas. En todos los juegos hay monedas y nadie pregunta de quién son.'],
    c11: ['Ya casi. ¿Sabes cuántos proyectos llegan a tener final? Yo tampoco, pero pocos.'],
    c1fin: ['Ya tengo color y no estoy enterrado. Día redondo, para ser un cubo.'],
    c2fin: ['Tengo voz, nombre y punto y coma. Me falta un representante.'],
    c3fin: ['Siete entre dos, tres. Y luego dicen que el raro soy yo.'],
    c4fin: ['Sesenta decisiones por segundo y todas son «un poco a la derecha».'],
    c5fin: ['Ahora soy igual de lento en todas partes. Eso se llama coherencia.'],
    c6fin: ['Ya sabes quién manda. No se lo digas al código, que es sensible.'],
    c7fin: ['Me mueves tú. Es raro, pero agradable.'],
    c8fin: ['No había catering. Había gris hasta el infinito.'],
    c9fin: ['Mira cómo se mueven. Yo entrenaba así de joven. Hace dos capítulos.'],
    c10fin: ['Soy rico. Tres monedas. No sé en qué gastarlas, pero soy rico.'],
    c11fin: ['Tenía un nombre horrible y un suelo gris. Ahora soy el protagonista de algo. Gracias.', 'Ahí fuera hay un Unity de verdad. Llévame. Sé dónde está todo.'],
    // Cosas que pasan en el editor
    play: ['¡Acción! …Vale, nadie me ha escrito nada. Hago de estatua.'],
    stop: ['Espera, que estaba a punto de…'],
    otroPlay: ['Hola, ¿nos conocemos? Tengo la sensación de que ya he hecho esto.'],
    selCamara: ['Es la Main Camera. No habla. Solo mira. Siempre mira.'],
    selLuz: ['La luz. Ponla de lado, que tengo un perfil bueno. Tengo seis.'],
    selSuelo: ['El suelo. Lleva años aguantándome sin una queja.'],
    color: ['¡Color! Ya no soy «ese gris». Ahora soy «ese».'],
    error: ['Eso rojo no va por ti. La consola le habla así a todo el mundo.', 'Tranquilidad. Primera línea, primer error. Los demás suelen ser contagio.', 'Me gusta cuando falla: por fin alguien lee la consola.'],
    arreglado: ['Compila. No sé qué has hecho, pero me siento mejor.', 'Verde otra vez. Aquí no ha pasado nada.'],
    paso: ['Eso ha salido.', 'Bien visto.', 'Un TODO menos. Quedan los demás.', 'Voy a fingir que sabía hacerlo.', 'Te está mirando un test. Actúa normal.', 'Oye, esto empieza a tener forma. De cubo, pero forma.'],
    pista: ['Mirar una pista no es trampa. Trampa es el `transform.position.x`.'],
    lejos: ['Estoy lejísimos. Aquí no hay nada. Ni modelado.'],
    abajo: ['Me he caído por debajo del suelo. Un clásico. Saluda a los demás bugs de mi parte.'],
    gigante: ['MÍRAME. SOY EL JEFE FINAL.'],
    gemelos: ['Hay otro yo. Dice que el original es él. Que alguien mire la Hierarchy.'],
    mudo: ['(Cube no dice nada. Su script está desmarcado.)'],
    sombrero: ['¿Eso es un sombrero? Es un sombrero. Dime que es un sombrero.'],
    camara: ['¿Has movido la cámara? Avisa, que estaba posando.'],
    bucle: ['He dado doscientas mil vueltas en un fotograma. Necesito sentarme.'],
    apagado: ['Me has quitado la casilla. Desde aquí no se ve n'],
    verdad: ['«Diferencias con Unity». Así que hay uno de verdad. ¿Y cómo es? ¿Hay más gente?'],
    choque: ['¡Au! Eso era un primo mío.', 'Me ha dado. Que conste que iba ganando.'],
    ganado: ['¡GANAMOS! No sé qué, pero ganamos.'],
    export: ['¿Una maleta? ¿Nos vamos a Unity? Voy a peinarme las aristas.'],
    informe: ['Un informe de errores. «No es un bug, es una función», diría yo. Pero tú, arréglalo.'],
    cuaderno: ['Has abierto el cuaderno. Las notas buenas son mías. Las útiles, no.'],
    quieto: ['Sigo aquí. No es una queja: es que sin Update tampoco tengo mucho plan.'],
    silencio: ['Entendido. Me callo. Ha sido un placer interrum'],
    vuelta: ['¿Me echabas de menos? No contestes, que quedaría en la consola.']
  };
  root.Guion = { GUION };
  if (typeof module !== 'undefined') module.exports = root.Guion;
})(typeof window !== 'undefined' ? window : globalThis);
