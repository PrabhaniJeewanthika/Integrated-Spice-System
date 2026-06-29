import { useEffect } from 'react';

/**
 * Global table navigation hook.
 * - Alt + T: Focuses the first data row of the first table on screen.
 * - ArrowDown/ArrowUp (when focused on a TR): Moves focus to the next/prev row.
 * - Enter (when focused on a TR): Clicks the primary action button in that row (like "Edit" or "View").
 */
export default function useGlobalTableNavigation() {
  useEffect(() => {
    // Helper to ensure rows can be focused
    const ensureTabIndex = (row) => {
      if (row && row.getAttribute('tabIndex') !== '0') {
        row.setAttribute('tabIndex', '0');
      }
    };

    const handleKeyDown = (e) => {
      const activeElement = document.activeElement;

      // 1. Alt + T to enter table navigation
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        // Find first TR in a Tbody
        const firstTr = document.querySelector('tbody tr');
        if (firstTr) {
          ensureTabIndex(firstTr);
          firstTr.focus();
          
          // Optional visual feedback for keyboard focus
          firstTr.style.outline = '2px solid #3182ce';
          firstTr.style.outlineOffset = '-2px';
        }
        return;
      }

      // 2. Navigation when a TR is focused
      if (activeElement && activeElement.tagName === 'TR') {
        
        // Remove outline from current when moving
        const clearOutline = () => {
          activeElement.style.outline = '';
        };

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          let next = activeElement.nextElementSibling;
          while (next && next.tagName !== 'TR') next = next.nextElementSibling;
          
          if (next) {
            clearOutline();
            ensureTabIndex(next);
            next.focus();
            next.style.outline = '2px solid #3182ce';
            next.style.outlineOffset = '-2px';
          }
        } 
        else if (e.key === 'ArrowUp') {
          e.preventDefault();
          let prev = activeElement.previousElementSibling;
          while (prev && prev.tagName !== 'TR') prev = prev.previousElementSibling;
          
          if (prev) {
            clearOutline();
            ensureTabIndex(prev);
            prev.focus();
            prev.style.outline = '2px solid #3182ce';
            prev.style.outlineOffset = '-2px';
          }
        }
        else if (e.key === 'Enter') {
          e.preventDefault();
          // Find an edit button or any clickable button
          const actionBtn = activeElement.querySelector('button[aria-label="Edit"], button[title="Edit"], button[aria-label="View"], button');
          if (actionBtn) {
            clearOutline();
            actionBtn.click();
          }
        }
        else if (e.key === 'Escape') {
          clearOutline();
          activeElement.blur();
        }
      }
    };

    // Remove focus styles on blur if they click away
    const handleFocusOut = (e) => {
      if (e.target && e.target.tagName === 'TR') {
        e.target.style.outline = '';
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusout', handleFocusOut);
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);
}
