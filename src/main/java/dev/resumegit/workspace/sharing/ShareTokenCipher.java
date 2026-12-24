package dev.resumegit.workspace.sharing;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;

@Component
public class ShareTokenCipher {
    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public ShareTokenCipher(@Value("${resume.sharing.encryption-secret:local-compose-development-key-only}") String secret) {
        try {
            byte[] derivedKey = MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8));
            this.key = new SecretKeySpec(derivedKey, "AES");
        } catch (GeneralSecurityException impossible) {
            throw new IllegalStateException("Could not initialize share-link encryption.", impossible);
        }
    }

    public byte[] encrypt(String token) {
        byte[] nonce = new byte[NONCE_BYTES];
        random.nextBytes(nonce);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, nonce));
            byte[] encrypted = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
            byte[] result = Arrays.copyOf(nonce, nonce.length + encrypted.length);
            System.arraycopy(encrypted, 0, result, nonce.length, encrypted.length);
            return result;
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not protect the share link.", e);
        }
    }

    public String decrypt(byte[] protectedToken) {
        if (protectedToken == null) return null;
        if (protectedToken.length <= NONCE_BYTES) {
            throw new IllegalStateException("Stored share link is invalid.");
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key,
                    new GCMParameterSpec(TAG_BITS, Arrays.copyOfRange(protectedToken, 0, NONCE_BYTES)));
            return new String(cipher.doFinal(Arrays.copyOfRange(protectedToken, NONCE_BYTES, protectedToken.length)),
                    StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not read the stored share link. Check the share-link encryption key.", e);
        }
    }
}
