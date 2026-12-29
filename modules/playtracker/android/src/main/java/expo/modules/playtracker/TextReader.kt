package expo.modules.playtracker

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Rect
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

/** Reads text from a picture on the phone itself. Nothing is uploaded. */
object TextReader {
  private val reader by lazy { TextRecognition.getClient(TextRecognizerOptions.Builder().setExecutor(java.util.concurrent.Executors.newSingleThreadExecutor { r ->
    // The game always goes first.
    Thread { android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND); r.run() }
  }).build()) }

  /** Never throws: a picture that can't be read gives null. */
  fun read(picture: Bitmap, done: (List<Line>?) -> Unit) = try {
    reader.process(InputImage.fromBitmap(picture, 0)).addOnSuccessListener { t ->
      done(t.textBlocks.flatMap { it.lines }.mapNotNull { l -> l.boundingBox?.let { b -> Line(l.text, b.left, b.top, b.width(), b.height(), light(picture, b)) } })
    }.addOnFailureListener { done(null) }
  } catch (e: Exception) { android.util.Log.w("playtracker", "text reader failed", e); done(null) }

  fun open(c: Context, uri: Uri): Bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.contentResolver, uri)) { d, _, _ -> d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE }

  private fun light(p: Bitmap, b: Rect): Float {
    var sum = 0f; var n = 0
    // Just above and below the letters: the area's own colour, not the text's.
    val gap = b.height() / 4 + 2
    for (i in 0..15) for (y in intArrayOf(b.top - gap, b.bottom + gap)) {
      val c = p.getPixel((b.left + b.width() * i / 15).coerceIn(0, p.width - 1), y.coerceIn(0, p.height - 1))
      sum += (0.299f * Color.red(c) + 0.587f * Color.green(c) + 0.114f * Color.blue(c)) / 255; n++
    }
    return sum / n
  }
}
