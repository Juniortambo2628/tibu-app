/**
 * Browser side of passkeys (App\Security\WebAuthn): turns the server's JSON
 * options into what navigator.credentials expects, and the browser's answer
 * back into base64url strings the server checks.
 */

export function base64url(buffer) {
    const bytes = new Uint8Array(buffer);
    let text = '';
    bytes.forEach((b) => (text += String.fromCharCode(b)));
    return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64url(text) {
    const padded = text
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(text.length / 4) * 4, '=');
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** Passkeys need WebAuthn and a browser that hands over the public key. */
export function passkeysSupported() {
    return (
        typeof window !== 'undefined' &&
        !!window.PublicKeyCredential &&
        typeof window.AuthenticatorAttestationResponse?.prototype?.getPublicKey === 'function'
    );
}

const credentialList = (list = []) => list.map((c) => ({ ...c, id: fromBase64url(c.id) }));

/** Make a new passkey on this device. */
export async function createPasskey(options) {
    const credential = await navigator.credentials.create({
        publicKey: {
            ...options,
            challenge: fromBase64url(options.challenge),
            user: { ...options.user, id: fromBase64url(options.user.id) },
            excludeCredentials: credentialList(options.excludeCredentials),
        },
    });
    const response = credential.response;
    return {
        id: credential.id,
        clientDataJSON: base64url(response.clientDataJSON),
        authenticatorData: base64url(response.getAuthenticatorData()),
        publicKey: base64url(response.getPublicKey()),
        publicKeyAlgorithm: response.getPublicKeyAlgorithm(),
    };
}

/** Sign in with a passkey on this device (or a nearby phone). */
export async function getPasskey(options) {
    const credential = await navigator.credentials.get({
        publicKey: {
            ...options,
            challenge: fromBase64url(options.challenge),
            allowCredentials: credentialList(options.allowCredentials),
        },
    });
    const response = credential.response;
    return {
        id: credential.id,
        clientDataJSON: base64url(response.clientDataJSON),
        authenticatorData: base64url(response.authenticatorData),
        signature: base64url(response.signature),
    };
}

/** A message for the person when the browser ceremony fails or is cancelled. */
export function passkeyError(error) {
    if (error?.name === 'NotAllowedError') return 'The passkey request was cancelled or timed out.';
    if (error?.name === 'InvalidStateError') return 'This device already has a passkey for your account.';
    return 'Something went wrong with the passkey. Please try again.';
}
