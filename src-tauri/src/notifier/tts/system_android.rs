use jni::objects::{JObject, JValue};
use jni::JavaVM;

pub fn speak(text: &str, volume: f32) -> Result<(), String> {
    let context = ndk_context::android_context();
    let vm = unsafe { JavaVM::from_raw(context.vm().cast()) }
        .map_err(|e| format!("Failed to access Android JVM: {e}"))?;
    let mut env = vm
        .attach_current_thread()
        .map_err(|e| format!("Failed to attach TTS thread to Android JVM: {e}"))?;
    let android_context = unsafe { JObject::from_raw(context.context().cast()) };
    let text = env
        .new_string(text)
        .map(JObject::from)
        .map_err(|e| format!("Failed to create Android TTS text: {e}"))?;

    let result = env.call_static_method(
        "com/deepnotifier/app/AndroidTts",
        "speak",
        "(Landroid/content/Context;Ljava/lang/String;F)V",
        &[
            JValue::Object(&android_context),
            JValue::Object(&text),
            JValue::Float(volume.clamp(0.0, 1.0)),
        ],
    );
    // ndk_context owns this global reference; JObject must not delete it.
    std::mem::forget(android_context);

    if let Err(error) = result {
        if env.exception_check().unwrap_or(false) {
            let _ = env.exception_describe();
            let _ = env.exception_clear();
        }
        return Err(format!("Android system TTS call failed: {error}"));
    }
    Ok(())
}
