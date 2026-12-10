import { el } from '../utils/dom.js';

const EXAMPLES = {
  'Consultar estado del pedido': '¿Dónde está mi pedido?',
  'Pedido retrasado': 'Mi pedido no ha llegado',
  'Cancelar pedido': 'Quiero cancelar mi pedido',
  'Solicitar devolución': 'Quiero devolver mi compra',
  'Consultar garantía': '¿Cómo solicito una garantía?',
  'Producto defectuoso': 'Mi producto no funciona',
  'Producto incorrecto': 'Recibí un producto incorrecto',
  'Hablar con un agente': 'Necesito hablar con un asesor',
  'Volver al menú': 'Regresar al menú',
  'Finalizar': 'Gracias'
};

export function createBotWelcome() {
  return el(
    'div',
    { className: 'bot-welcome' },
    el('span', {
      className: 'bot-welcome__label',
      text: 'ASISTENTE VIRTUAL'
    }),
    el('h3', {
      text: '¡Hola! ¿En qué podemos ayudarte?'
    }),
    el('p', {
      text: 'Consulta pedidos, recibe orientación sobre devoluciones y garantías o solicita atención personalizada.'
    })
  );
}

export function createBotGuidance(node, offerAgent) {
  const examples = (node.options || [])
    .map(option => EXAMPLES[option.label] || option.label)
    .slice(0, 3);

  const container = el('div', {
    className: 'bot-guidance'
  });

  container.append(
    el('strong', {
      text: offerAgent
        ? '¿Necesitas ayuda adicional?'
        : 'También puedes escribir tu respuesta'
    })
  );

  if (examples.length && node.type !== 'TEXT_INPUT') {
    container.append(
      el('p', {
        text: `Por ejemplo: ${examples
          .map(example => `«${example}»`)
          .join(', ')}.`
      })
    );
  }

    container.append(
    el('p', {
        className: 'bot-guidance__hint',
        text:
        'Puedes saludar, agradecer, elegir una opción, ' +
        'cambiar de tema o solicitar atención humana.'
    })
    );

  return container;
}