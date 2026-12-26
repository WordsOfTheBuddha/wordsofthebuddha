interface ImportMetaEnv {
    /** Optional: R2 public origin for voice assets (e.g. https://hear.wordsofthebuddha.org). Omit for local /audio/… */
    readonly PUBLIC_AUDIO_BASE_URL?: string;
    /** Optional: R2 public origin for Dhammapada illustration assets (e.g. https://art.wordsofthebuddha.org). Omit for local /dhp-art/… */
    readonly PUBLIC_DHP_ART_BASE_URL?: string;
    /** Optional: public origin for the by-heart course's films and sound. Omit to use the one in courseMedia.json. */
    readonly PUBLIC_COURSE_MEDIA_BASE_URL?: string;
    readonly FIREBASE_PRIVATE_KEY_ID: string;
    readonly FIREBASE_PRIVATE_KEY: string;
    readonly FIREBASE_PROJECT_ID: string;
    readonly FIREBASE_CLIENT_EMAIL: string;
    readonly FIREBASE_CLIENT_ID: string;
    readonly FIREBASE_AUTH_URI: string;
    readonly FIREBASE_TOKEN_URI: string;
    readonly FIREBASE_AUTH_CERT_URL: string;
    readonly FIREBASE_CLIENT_CERT_URL: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
