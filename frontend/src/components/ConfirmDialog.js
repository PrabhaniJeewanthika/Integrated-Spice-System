import { useRef } from "react";
import {
  AlertDialog, AlertDialogBody, AlertDialogContent, AlertDialogFooter,
  AlertDialogHeader, AlertDialogOverlay,
  Button, Text, useColorModeValue,
} from "@chakra-ui/react";

/**
 * ConfirmDialog — reusable confirmation popup for all form submissions.
 *
 * Usage in any page:
 *   1. Add state:
 *        const [confirmState, setConfirmState] = useState(null);
 *        const confirmDisc = useDisclosure();
 *
 *   2. Add helper:
 *        function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
 *          setConfirmState({ title, body, action, label, scheme });
 *          confirmDisc.onOpen();
 *        }
 *        function runConfirm() {
 *          confirmDisc.onClose();
 *          confirmState?.action();
 *        }
 *
 *   3. Replace button onClick:
 *        onClick={() => askConfirm("Save Product", "Save changes to this product?", saveProduct, "Save")}
 *
 *   4. Add to JSX:
 *        <ConfirmDialog
 *          isOpen={confirmDisc.isOpen}
 *          onClose={confirmDisc.onClose}
 *          onConfirm={runConfirm}
 *          title={confirmState?.title}
 *          body={confirmState?.body}
 *          confirmLabel={confirmState?.label}
 *          colorScheme={confirmState?.scheme}
 *          isLoading={saving}
 *        />
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm Action",
  body = "Are you sure you want to proceed?",
  confirmLabel = "Confirm",
  colorScheme = "green",
  isLoading = false,
}) {
  const cancelRef = useRef();
  const confirmRef = useRef();

  const bg         = useColorModeValue("white", "#0D1A2D");
  const border     = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.07)");
  const headerColor = useColorModeValue("#0F172A", "#EEF4FF");
  const bodyColor  = useColorModeValue("#475569", "#8096B4");
  const footerBg   = useColorModeValue("#F8FAFC", "rgba(255,255,255,0.02)");

  return (
    <AlertDialog
      isOpen={isOpen}
      leastDestructiveRef={confirmRef}
      onClose={onClose}
      isCentered
      motionPreset="slideInBottom"
    >
      <AlertDialogOverlay bg="blackAlpha.500" backdropFilter="blur(4px)" />

      <AlertDialogContent
        bg={bg}
        border="1px solid"
        borderColor={border}
        borderRadius="16px"
        boxShadow="0 24px 60px rgba(0,0,0,0.18)"
        mx={4}
        overflow="hidden"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (document.activeElement && document.activeElement.tagName === "BUTTON") {
              return; // Let native enter trigger the button
            }
            e.preventDefault();
            if (!isLoading) onConfirm();
          } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            const buttons = Array.from(e.currentTarget.querySelectorAll('button:not([disabled])'));
            if (buttons.length === 0) return;
            const currentIndex = buttons.indexOf(document.activeElement);
            if (currentIndex === -1) {
              buttons[0].focus();
            } else {
              const nextIndex = e.key === "ArrowRight" 
                ? (currentIndex + 1) % buttons.length 
                : (currentIndex - 1 + buttons.length) % buttons.length;
              buttons[nextIndex].focus();
            }
          }
        }}
      >
        <AlertDialogHeader
          fontSize="16px"
          fontWeight="700"
          color={headerColor}
          pt={5}
          px={6}
          pb={2}
          letterSpacing="-0.3px"
        >
          {title}
        </AlertDialogHeader>

        <AlertDialogBody px={6} pb={4}>
          <Text fontSize="14px" color={bodyColor} lineHeight="1.6">
            {body}
          </Text>
        </AlertDialogBody>

        <AlertDialogFooter
          bg={footerBg}
          borderTop="1px solid"
          borderColor={border}
          px={6}
          py={4}
          gap={2}
        >
          <Button
            ref={cancelRef}
            onClick={onClose}
            variant="ghost"
            size="sm"
            borderRadius="10px"
            fontWeight="600"
            isDisabled={isLoading}
            flex={1}
          >
            Cancel
          </Button>
          <Button
            ref={confirmRef}
            colorScheme={colorScheme}
            onClick={onConfirm}
            isLoading={isLoading}
            size="sm"
            borderRadius="10px"
            fontWeight="600"
            flex={1}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
