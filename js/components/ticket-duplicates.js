
import {
  getDuplicateTickets,
  getManualDuplicateTickets
} from '../api/tickets.api.js';

import { el } from '../utils/dom.js';
import { statuses } from '../utils/roles.js';

export async function confirmDuplicateTickets(input) {
  const result = input.customerId
    ? await getManualDuplicateTickets(
      input.customerId,
      input.categoryId,
      input.orderId
    )
    : await getDuplicateTickets(
      input.categoryId,
      input.orderId
    );

  if (!result.hasDuplicates) {
    return true;
  }

  return showDuplicateDialog(result.matches || []);
}

function showDuplicateDialog(matches) {
  return new Promise((resolve) => {
    const dialog = el('dialog', {
      className: 'duplicate-dialog',
      attrs: {
        'aria-labelledby': 'duplicate-dialog-title'
      }
    });

    const list = el('ul', {
      className: 'duplicate-dialog__list'
    });

    for (const ticket of matches) {
      list.append(
        el(
          'li',
          { className: 'duplicate-dialog__item' },
          el('strong', {
            text: `${ticket.code} — ${ticket.title}`
          }),
          el('span', {
            className: 'small-muted',
            text: statuses[ticket.status] || ticket.status
          })
        )
      );
    }

    const cancelButton = el('button', {
      className: 'button button--ghost',
      text: 'Cancelar',
      attrs: { type: 'button' }
    });

    const continueButton = el('button', {
      className: 'button',
      text: 'Crear de todas formas',
      attrs: { type: 'button' }
    });

    cancelButton.addEventListener('click', () => {
      dialog.close('cancel');
    });

    continueButton.addEventListener('click', () => {
      dialog.close('continue');
    });

    dialog.addEventListener('close', () => {
      const shouldContinue = dialog.returnValue === 'continue';

      dialog.remove();
      resolve(shouldContinue);
    }, { once: true });

    dialog.append(
      el('h2', {
        text: 'Posibles tickets duplicados',
        attrs: { id: 'duplicate-dialog-title' }
      }),
      el('p', {
        text: 'Existen solicitudes activas similares. ¿Deseas continuar?'
      }),
      list,
      el(
        'div',
        { className: 'duplicate-dialog__actions' },
        cancelButton,
        continueButton
      )
    );

    document.body.append(dialog);

    dialog.showModal();
    cancelButton.focus();
  });
}
