/**
 * BarcodeScanner — webcam-based barcode/QR scanner using html5-qrcode.
 *
 * Props:
 *   isOpen       {bool}     — controls visibility
 *   onClose      {fn}       — called when user closes the scanner
 *   onScan       {fn(code)} — called with the decoded barcode string
 *   title        {string}   — modal title (default "Scan Barcode")
 */
import { useEffect, useRef } from "react";
import {
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton,
  ModalBody, ModalFooter, Button, Box, Text, VStack, Icon,
} from "@chakra-ui/react";
import { FiCamera } from "react-icons/fi";

const SCANNER_ID = "paradise-barcode-reader";

export default function BarcodeScanner({ isOpen, onClose, onScan, title = "Scan Barcode" }) {
  const scannerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    let html5QrCode;

    // Defer import so bundle stays light when scanner is not used
    import("html5-qrcode").then(({ Html5Qrcode }) => {
      html5QrCode = new Html5Qrcode(SCANNER_ID);
      scannerRef.current = html5QrCode;

      html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 150 } },
        (decodedText) => {
          onScan(decodedText);
          // Stop automatically after first scan
          if (html5QrCode && html5QrCode.isScanning) {
            html5QrCode.stop().catch(() => {});
          }
          onClose();
        },
        () => { /* scan errors — ignore */ }
      ).catch((err) => {
        console.warn("Camera start failed:", err);
      });
    });

    return () => {
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            scannerRef.current.stop().catch(() => {});
          }
        } catch (err) {
          console.warn("Failed to stop scanner in cleanup:", err);
        }
        scannerRef.current = null;
      }
    };
  }, [isOpen, onScan, onClose]);

  function handleClose() {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          scannerRef.current.stop().catch(() => {});
        }
      } catch (err) {
        console.warn("Failed to stop scanner in handleClose:", err);
      }
      scannerRef.current = null;
    }
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="md" isCentered>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <VStack spacing={0} align="flex-start">
            <Text>{title}</Text>
            <Text fontSize="xs" color="gray.500" fontWeight="normal">
              Point camera at a product barcode or QR code
            </Text>
          </VStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={2}>
          <VStack spacing={3}>
            {/* Scanner target area — html5-qrcode renders into this div */}
            <Box
              id={SCANNER_ID}
              w="full"
              minH="280px"
              borderRadius="xl"
              overflow="hidden"
              bg="black"
              position="relative"
            />
            <Box
              borderRadius="lg"
              bg="blue.50"
              px={3}
              py={2}
              w="full"
            >
              <Text fontSize="xs" color="blue.700" textAlign="center">
                <Icon as={FiCamera} mr={1} />
                Scanner will auto-close after a successful read.
                Make sure your camera is not blocked by another app.
              </Text>
            </Box>
          </VStack>
        </ModalBody>
        <ModalFooter pt={2}>
          <Button onClick={handleClose} variant="ghost" size="sm">Cancel</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
