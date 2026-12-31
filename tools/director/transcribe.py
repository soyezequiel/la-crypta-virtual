"""Transcribe only local files using a previously cached multilingual model."""
import os
import sys
import av
import numpy as np
from faster_whisper import WhisperModel

# Accept browser Opus directly, including with PyAV versions that no longer
# accept the metadata_errors keyword in faster-whisper's file loader.
resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
chunks = []
with av.open(sys.argv[1]) as container:
    for frame in container.decode(audio=0):
        chunks.extend(sample.to_ndarray().ravel() for sample in resampler.resample(frame))
        if len(chunks) > 16000:
            raise ValueError("Audio demasiado largo")
chunks.extend(sample.to_ndarray().ravel() for sample in resampler.resample(None))
audio = np.concatenate(chunks)[:16000 * 125]
model = WhisperModel(os.environ.get("DIRECTOR_MODEL", "small"), device="cpu",
                     compute_type="int8", local_files_only=True, cpu_threads=4)
segments, _ = model.transcribe(audio, language="es", beam_size=3,
                               vad_filter=True, condition_on_previous_text=False)
print(" ".join(segment.text.strip() for segment in segments))
