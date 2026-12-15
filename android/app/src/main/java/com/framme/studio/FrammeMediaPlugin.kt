package com.framme.studio

import android.content.ContentValues
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Surface
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.Segmentation
import com.google.mlkit.vision.segmentation.selfie.SelfieSegmenterOptions
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * Native Android MediaStore Gallery & Hardware H.264 MediaCodec/MediaMuxer bridge for Framme.
 * Saves static PNG/JPEG/GIF slides directly to Pictures/Framme and deterministic MP4 loops &
 * Carousel Pan Reels directly to Movies/Framme using Android's built-in hardware encoder.
 */
@CapacitorPlugin(name = "FrammeMedia")
class FrammeMediaPlugin : Plugin() {

    private class Mp4Session(
        val id: String,
        val width: Int,
        val height: Int,
        val fps: Int,
        val fileName: String,
        val albumName: String,
        val tempFile: File,
        val encoder: MediaCodec,
        val inputSurface: Surface,
        val muxer: MediaMuxer
    ) {
        var trackIndex: Int = -1
        var muxerStarted: Boolean = false
        var encodedFrameCount: Long = 0
        val bufferInfo = MediaCodec.BufferInfo()
        val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    }

    private val sessions = ConcurrentHashMap<String, Mp4Session>()
    private val worker = Executors.newSingleThreadExecutor()

    private fun sanitizeAlbum(raw: String?): String {
        val cleaned = (raw ?: "Framme")
            .replace("..", "")
            .replace(Regex("[^a-zA-Z0-9 _/-]"), "")
            .trim('/')
        return if (cleaned.isEmpty()) "Framme" else cleaned
    }

    private fun sanitizeFileName(raw: String?, fallback: String): String {
        val cleaned = (raw ?: fallback)
            .replace(Regex("[^a-zA-Z0-9._-]"), "_")
            .trim('_')
        return if (cleaned.isEmpty()) fallback else cleaned
    }

    @PluginMethod
    fun saveImageToGallery(call: PluginCall) {
        val base64Data = call.getString("base64Data")
        if (base64Data.isNullOrEmpty()) {
            call.reject("Missing base64Data")
            return
        }
        val fileName = sanitizeFileName(call.getString("fileName"), "framme_export.png")
        val mimeType = call.getString("mimeType") ?: "image/png"
        val albumName = sanitizeAlbum(call.getString("albumName"))

        worker.execute {
            try {
                val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                val relPath = "${Environment.DIRECTORY_PICTURES}/$albumName"
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
                    put(MediaStore.Images.Media.MIME_TYPE, mimeType)
                    put(MediaStore.Images.Media.RELATIVE_PATH, relPath)
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }

                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Failed to create MediaStore image entry")

                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                    out.flush()
                } ?: throw IllegalStateException("Failed to open image output stream")

                val doneValues = ContentValues().apply {
                    put(MediaStore.Images.Media.IS_PENDING, 0)
                }
                resolver.update(uri, doneValues, null, null)

                val result = JSObject().apply {
                    put("uri", uri.toString())
                    put("path", "$relPath/$fileName")
                }
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Failed to save image: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun startMp4Session(call: PluginCall) {
        val reqW = call.getInt("width") ?: 1080
        val reqH = call.getInt("height") ?: 1350
        val fps = (call.getInt("fps") ?: 24).coerceIn(12, 60)
        val fileName = sanitizeFileName(call.getString("fileName"), "framme_loop.mp4")
        val albumName = sanitizeAlbum(call.getString("albumName"))

        // H.264 YUV420 encoders require even width and height
        val width = (reqW and 1.inv()).coerceAtLeast(16)
        val height = (reqH and 1.inv()).coerceAtLeast(16)

        worker.execute {
            try {
                val sessionId = UUID.randomUUID().toString()
                val tempFile = File(context.cacheDir, "framme_enc_$sessionId.mp4")

                val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
                    setInteger(
                        MediaFormat.KEY_COLOR_FORMAT,
                        MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface
                    )
                    val bitRate = (width.toLong() * height.toLong() * fps * 14 / 100)
                        .toInt()
                        .coerceIn(2_500_000, 12_000_000)
                    setInteger(MediaFormat.KEY_BIT_RATE, bitRate)
                    setInteger(MediaFormat.KEY_FRAME_RATE, fps)
                    setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
                }

                val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
                encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
                val inputSurface = encoder.createInputSurface()
                encoder.start()

                val muxer = MediaMuxer(tempFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

                val session = Mp4Session(
                    id = sessionId,
                    width = width,
                    height = height,
                    fps = fps,
                    fileName = fileName,
                    albumName = albumName,
                    tempFile = tempFile,
                    encoder = encoder,
                    inputSurface = inputSurface,
                    muxer = muxer
                )
                sessions[sessionId] = session

                val result = JSObject().apply {
                    put("sessionId", sessionId)
                }
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Failed to start MP4 encoder: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun appendMp4Frame(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        val jpegBase64 = call.getString("jpegBase64")
        if (sessionId.isNullOrEmpty() || jpegBase64.isNullOrEmpty()) {
            call.reject("Missing sessionId or jpegBase64")
            return
        }
        val session = sessions[sessionId]
        if (session == null) {
            call.reject("Unknown MP4 session: $sessionId")
            return
        }

        worker.execute {
            try {
                val bytes = Base64.decode(jpegBase64, Base64.DEFAULT)
                val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    ?: throw IllegalStateException("Failed to decode frame bitmap")

                val canvas = session.inputSurface.lockCanvas(null)
                try {
                    val dst = Rect(0, 0, session.width, session.height)
                    canvas.drawBitmap(bitmap, null, dst, session.paint)
                } finally {
                    session.inputSurface.unlockCanvasAndPost(canvas)
                    bitmap.recycle()
                }

                drainEncoder(session, endOfStream = false)
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to encode MP4 frame: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun finishMp4Session(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        if (sessionId.isNullOrEmpty()) {
            call.reject("Missing sessionId")
            return
        }
        val session = sessions.remove(sessionId)
        if (session == null) {
            call.reject("Unknown MP4 session: $sessionId")
            return
        }

        worker.execute {
            try {
                session.encoder.signalEndOfInputStream()
                drainEncoder(session, endOfStream = true)
                releaseSession(session)

                val relPath = "${Environment.DIRECTORY_MOVIES}/${session.albumName}"
                val values = ContentValues().apply {
                    put(MediaStore.Video.Media.DISPLAY_NAME, session.fileName)
                    put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
                    put(MediaStore.Video.Media.RELATIVE_PATH, relPath)
                    put(MediaStore.Video.Media.IS_PENDING, 1)
                }

                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Failed to create MediaStore video entry")

                resolver.openOutputStream(uri)?.use { out ->
                    FileInputStream(session.tempFile).use { input ->
                        input.copyTo(out)
                    }
                    out.flush()
                } ?: throw IllegalStateException("Failed to write video output stream")

                val doneValues = ContentValues().apply {
                    put(MediaStore.Video.Media.IS_PENDING, 0)
                }
                resolver.update(uri, doneValues, null, null)
                session.tempFile.delete()

                val result = JSObject().apply {
                    put("uri", uri.toString())
                    put("path", "$relPath/${session.fileName}")
                }
                call.resolve(result)
            } catch (e: Exception) {
                releaseSession(session)
                session.tempFile.delete()
                call.reject("Failed to finalize MP4: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun cancelMp4Session(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        if (!sessionId.isNullOrEmpty()) {
            val session = sessions.remove(sessionId)
            if (session != null) {
                worker.execute {
                    releaseSession(session)
                    session.tempFile.delete()
                }
            }
        }
        call.resolve()
    }

    /**
     * 100% offline bundled Google ML Kit Subject/Person Segmentation.
     * Decodes the provided image, runs single-image neural segmentation on-device,
     * and returns a smooth anti-aliased white-on-transparent PNG alpha mask.
     */
    @PluginMethod
    fun segmentSubject(call: PluginCall) {
        val imageBase64 = call.getString("imageBase64")
        if (imageBase64.isNullOrEmpty()) {
            call.reject("Missing imageBase64")
            return
        }

        worker.execute {
            try {
                val bytes = Base64.decode(imageBase64, Base64.DEFAULT)
                val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    ?: throw IllegalStateException("Failed to decode image for segmentation")

                val options = SelfieSegmenterOptions.Builder()
                    .setDetectorMode(SelfieSegmenterOptions.SINGLE_IMAGE_MODE)
                    .build()
                val segmenter = Segmentation.getClient(options)
                val inputImage = InputImage.fromBitmap(bitmap, 0)

                segmenter.process(inputImage)
                    .addOnSuccessListener { mask ->
                        try {
                            val mw = mask.width
                            val mh = mask.height
                            val buf = mask.buffer
                            buf.rewind()
                            val pixels = IntArray(mw * mh)
                            for (i in 0 until mw * mh) {
                                val conf = buf.float
                                val alpha = (((conf - 0.34f) / 0.34f).coerceIn(0f, 1f) * 255f).toInt()
                                pixels[i] = Color.argb(alpha, 255, 255, 255)
                            }
                            val maskBitmap = Bitmap.createBitmap(pixels, mw, mh, Bitmap.Config.ARGB_8888)
                            val baos = ByteArrayOutputStream()
                            maskBitmap.compress(Bitmap.CompressFormat.PNG, 100, baos)
                            maskBitmap.recycle()
                            val maskBase64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)

                            val result = JSObject().apply {
                                put("maskBase64", maskBase64)
                                put("width", mw)
                                put("height", mh)
                            }
                            call.resolve(result)
                        } catch (e: Exception) {
                            call.reject("Failed to build cutout mask: ${e.message}", e)
                        } finally {
                            bitmap.recycle()
                            segmenter.close()
                        }
                    }
                    .addOnFailureListener { err ->
                        bitmap.recycle()
                        segmenter.close()
                        call.reject("Offline segmentation failed: ${err.message}", err)
                    }
            } catch (e: Exception) {
                call.reject("Failed to run subject cutout: ${e.message}", e)
            }
        }
    }

    private fun drainEncoder(session: Mp4Session, endOfStream: Boolean) {
        val timeoutUs = if (endOfStream) 20_000L else 5_000L
        val frameDurationUs = 1_000_000L / session.fps
        var eosEmptyRetries = 0

        while (true) {
            val outIndex = session.encoder.dequeueOutputBuffer(session.bufferInfo, timeoutUs)
            when {
                outIndex == MediaCodec.INFO_TRY_AGAIN_LATER -> {
                    if (!endOfStream || ++eosEmptyRetries > 120) break
                }
                outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                    if (!session.muxerStarted) {
                        val newFormat = session.encoder.outputFormat
                        session.trackIndex = session.muxer.addTrack(newFormat)
                        session.muxer.start()
                        session.muxerStarted = true
                    }
                }
                outIndex >= 0 -> {
                    val encodedData = session.encoder.getOutputBuffer(outIndex)
                    val info = session.bufferInfo
                    val isConfig = (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0

                    if (!isConfig && info.size > 0 && session.muxerStarted && encodedData != null) {
                        encodedData.position(info.offset)
                        encodedData.limit(info.offset + info.size)

                        // Stamp deterministic frame PTS so loop timing matches chosen FPS exactly
                        val adjustedInfo = MediaCodec.BufferInfo().apply {
                            set(
                                info.offset,
                                info.size,
                                session.encodedFrameCount * frameDurationUs,
                                info.flags
                            )
                        }
                        session.muxer.writeSampleData(session.trackIndex, encodedData, adjustedInfo)
                        session.encodedFrameCount++
                    }

                    session.encoder.releaseOutputBuffer(outIndex, false)
                    if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                        break
                    }
                }
            }
        }
    }

    private fun releaseSession(session: Mp4Session) {
        try {
            session.encoder.stop()
        } catch (_: Exception) {
        }
        try {
            session.encoder.release()
        } catch (_: Exception) {
        }
        try {
            session.inputSurface.release()
        } catch (_: Exception) {
        }
        try {
            if (session.muxerStarted) {
                session.muxer.stop()
            }
        } catch (_: Exception) {
        }
        try {
            session.muxer.release()
        } catch (_: Exception) {
        }
    }
}
