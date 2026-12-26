import { FieldValue } from "firebase-admin/firestore";
import { db, isFirebaseInitialized } from "../service/firebase/server";
import { interestId } from "./courseInterest";

/** People to write to when the course at /learn opens. */
const COLLECTION = "courseInterest";
const ALREADY_EXISTS = 6;

/** Keeps the address once. Returns false when it could not be stored. */
export async function saveCourseInterest(email: string): Promise<boolean> {
	if (!isFirebaseInitialized || !db) return false;
	try {
		await db.collection(COLLECTION).doc(interestId(email)).create({
			email,
			course: "by-heart",
			createdAt: FieldValue.serverTimestamp(),
		});
		return true;
	} catch (error) {
		if ((error as { code?: unknown }).code === ALREADY_EXISTS) return true;
		console.error("[course-interest] firestore write failed", error);
		return false;
	}
}
