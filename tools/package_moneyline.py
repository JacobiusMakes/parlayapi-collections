"""Pack the native Go reader and run its extracted binary on the build host."""
import hashlib
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import zipfile


def main():
    root = Path(__file__).resolve().parents[1]
    source = root / "go" / "moneyline"
    target = subprocess.check_output(["go", "env", "GOOS", "GOARCH"], text=True).split()
    system, arch = target
    suffix = ".exe" if system == "windows" else ""
    program = "moneyline" + suffix
    output = Path(sys.argv[1])
    output.mkdir(parents=True, exist_ok=True)
    archive = output / f"moneyline-{system}-{arch}.zip"
    with tempfile.TemporaryDirectory() as scratch:
        work = Path(scratch)
        binary = work / program
        subprocess.run(["go", "build", "-trimpath", "-buildvcs=false", "-o", str(binary), "."],
                       cwd=source, env={**os.environ, "CGO_ENABLED": "0"}, check=True)
        files = [(program, binary), ("START.md", source / "START.md"), ("LICENSE", root / "LICENSE")]
        with zipfile.ZipFile(archive, "w") as bundle:
            for name, path in files:
                entry = zipfile.ZipInfo(name)
                entry.create_system = 3
                mode = 0o755 if name == program else 0o644
                entry.external_attr = (stat.S_IFREG | mode) << 16
                contents = path.read_bytes() if name == program else path.read_text(encoding="utf-8").encode("utf-8")
                bundle.writestr(entry, contents, compress_type=zipfile.ZIP_DEFLATED)
        extracted = work / "unpacked"
        with zipfile.ZipFile(archive) as bundle:
            assert bundle.namelist() == [name for name, _ in files]
            bundle.extractall(extracted)
            if system != "windows":
                (extracted / program).chmod(bundle.getinfo(program).external_attr >> 16)
        executable = str(extracted / program)
        def run(*args, status=0):
            result = subprocess.run([executable, *args], cwd=extracted, capture_output=True, text=True)
            if result.returncode != status:
                raise RuntimeError(f"{args} returned {result.returncode}: {result.stderr}")
            return result.stdout

        assert "Fictional basketball example" in run()
        assert "overround +4.34 percentage points" in run("--prices", "+105", "-125")
        assert "Sum 100.00%" in run("--prices", "+125", "-125")
        assert "Sum 95.24%" in run("--prices", "+110", "+110")
        assert run("--prices", "1.91", "-110", status=2) == ""
        assert run("--prices", "0", "-110", status=2) == ""
        assert run("--prices", "-110", status=2) == ""
        assert "board.json" in run("--help")
        saved = extracted / "board.json"
        saved.write_text('{"demo":true,"sport_key":"basketball_nba","events_returned":0,"events":[]}')
        assert "zero events" in run(str(saved))
        saved.write_text("{}")
        assert run(str(saved), status=1) == ""
    print(f"Native verification passed for {system}/{arch}.")
    print(hashlib.sha256(archive.read_bytes()).hexdigest(), archive.name)


if __name__ == "__main__":
    main()
