import { useEffect } from 'react';

/**
 * Global shortcuts hook.
 * - Ctrl + S: Submits the currently open form/modal.
 * - Alt + N: Triggers the primary "Add New" button on the screen.
 */
export default function useGlobalShortcuts() {
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. Ctrl + S to save/submit
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault(); // prevent browser save dialog
        
        // Find the active container (modal content or fallback to main)
        const container = document.activeElement?.closest('.chakra-modal__content') || 
                          document.querySelector('.chakra-modal__content') || 
                          document.activeElement?.closest('form') || 
                          document.querySelector('main');
                          
        if (!container) return;

        // Find primary action button: type="submit" or text includes Save/Add/Submit/Create
        const buttons = Array.from(container.querySelectorAll('button:not([disabled])'));
        
        // Priority 1: type="submit"
        let submitBtn = buttons.find(b => b.type === 'submit');
        
        // Priority 2: Primary color scheme (Chakra UI applies classes/styles, but text is easier to check)
        if (!submitBtn) {
          submitBtn = buttons.find(b => {
            const text = b.textContent?.toLowerCase() || '';
            return text.includes('save') || 
                   text.includes('add') || 
                   text.includes('submit') || 
                   text.includes('create') ||
                   text.includes('confirm');
          });
        }

        if (submitBtn) {
          submitBtn.click();
        }
      }

      // 2. Alt + N to add new item
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        
        // Don't trigger if a modal is already open
        if (document.querySelector('.chakra-modal__content')) return;

        // Look for buttons that say "Add", "New", "Create"
        const main = document.querySelector('main');
        if (!main) return;
        
        const buttons = Array.from(main.querySelectorAll('button:not([disabled])'));
        const newBtn = buttons.find(b => {
          const text = b.textContent?.toLowerCase() || '';
          return text.includes('add') || text.includes('new') || text.includes('create');
        });

        if (newBtn) {
          newBtn.click();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}
