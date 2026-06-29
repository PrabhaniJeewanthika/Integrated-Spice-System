import { useEffect } from 'react';

/**
 * Global arrow navigation hook.
 * If ArrowUp/ArrowDown are pressed, it finds the closest modal or form container
 * and moves focus between inputs, making data entry feel like Excel.
 */
export default function useGlobalArrowNavigation() {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;

      const activeElement = document.activeElement;
      if (!activeElement || activeElement.tagName === 'BODY') return;

      // Don't hijack if user is in a textarea (needs arrows to move cursor)
      // or select (needs arrows to change option natively)
      if (activeElement.tagName === 'TEXTAREA' || activeElement.tagName === 'SELECT') return;

      // Find the container bounding this form (modal, form, or main area)
      const container = activeElement.closest('.chakra-modal__content') || 
                        activeElement.closest('form') || 
                        activeElement.closest('main') || 
                        document.body;

      const focusableElements = container.querySelectorAll(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
      );
      
      const elementsArray = Array.from(focusableElements).filter(
        el => el.tabIndex >= 0 && el.offsetParent !== null && window.getComputedStyle(el).visibility !== 'hidden'
      );
      
      if (elementsArray.length === 0) return;

      const currentIndex = elementsArray.indexOf(activeElement);
      if (currentIndex === -1) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIndex = (currentIndex + 1) % elementsArray.length;
        elementsArray[nextIndex].focus();
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIndex = (currentIndex - 1 + elementsArray.length) % elementsArray.length;
        elementsArray[prevIndex].focus();
      }
    };

    // Use capture phase to intercept before native scroll happens
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, []);
}
