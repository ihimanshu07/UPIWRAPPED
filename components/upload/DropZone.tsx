'use client';

import { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface Props {
  accept: string;
  onFile: (file: File) => void;
  disabled?: boolean;
}

/**
 * Drag-and-drop + click-to-pick. The whole thing is a <button> so keyboard
 * users get it for free; the hidden <input type=file> does the real work.
 */
export function DropZone({ accept, onFile, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    [onFile],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <motion.button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        animate={{ scale: dragging ? 1.015 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className={`flex h-[132px] w-full flex-col items-center justify-center gap-2.5 rounded-card border border-dashed text-center transition-colors duration-200 disabled:opacity-40 ${
          dragging
            ? 'border-accent bg-accent/[0.07]'
            : 'border-hairline bg-surface hover:bg-surfaceHi'
        }`}
      >
        <span className={`t-label ${dragging ? 'text-accent' : 'text-paper'}`}>
          {dragging ? 'Drop it' : 'Choose a statement'}
        </span>
        <span className="t-body text-[13px]">CSV or PDF · drag and drop or tap</span>
      </motion.button>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
