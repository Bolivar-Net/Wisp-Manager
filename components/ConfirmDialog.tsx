"use client";

import { Modal } from "./Modal";

type Props = {
  titulo: string;
  descripcion: string;
  textoConfirmar: string;
  peligroso?: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
};

export function ConfirmDialog({
  titulo,
  descripcion,
  textoConfirmar,
  peligroso,
  onCancelar,
  onConfirmar,
}: Props) {
  return (
    <Modal onClose={onCancelar} ancho="max-w-sm">
      <h2 className="font-display text-lg font-semibold text-ink-900 mb-2">{titulo}</h2>
      <p className="text-sm text-ink-500 mb-6">{descripcion}</p>
      <div className="flex justify-end gap-2">
        <button onClick={onCancelar} className="btn-secondary">
          Cancelar
        </button>
        <button onClick={onConfirmar} className={peligroso ? "btn-danger" : "btn-primary"}>
          {textoConfirmar}
        </button>
      </div>
    </Modal>
  );
}
