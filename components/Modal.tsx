"use client";

export function Modal({
  children,
  onClose,
  ancho = "max-w-md",
}: {
  children: React.ReactNode;
  onClose: () => void;
  ancho?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-ink-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className={`relative w-full ${ancho} card p-6 max-h-[90vh] overflow-y-auto`}>
        {children}
      </div>
    </div>
  );
}
