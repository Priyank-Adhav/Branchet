package dev.resumegit.workspace.sharing;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ShareTokenCipherTest {
    private final ShareTokenCipher cipher = new ShareTokenCipher("a-long-test-only-encryption-secret");

    @Test
    void protectsAndRecoversTheSameTokenWithFreshCiphertextEachTime() {
        String token = "review-link-token";
        byte[] first = cipher.encrypt(token);
        byte[] second = cipher.encrypt(token);

        assertEquals(token, cipher.decrypt(first));
        assertNotEquals(java.util.Arrays.toString(first), java.util.Arrays.toString(second));
    }

    @Test
    void rejectsTamperedCiphertext() {
        byte[] encrypted = cipher.encrypt("review-link-token");
        encrypted[encrypted.length - 1] ^= 1;

        assertThrows(IllegalStateException.class, () -> cipher.decrypt(encrypted));
    }

    @Test
    void allowsLegacyRowsWithoutRecoverableCiphertext() {
        assertNull(cipher.decrypt(null));
    }
}
