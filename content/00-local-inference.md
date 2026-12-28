# Module 0: Local inference on your GPU

In this module a language model runs on your own computer, on your own graphics card (GPU), with nothing sent to the internet once it is downloaded. You will check your GPU, pick the right build of `llama.cpp`, run a model, measure how fast it is, and finally serve it so that other programs can talk to it.

The lesson is shown as tabs. **Common** holds the two jobs every GPU shares: the module folder and the model download. Do it once, whichever GPU you have. Then pick the tab for your GPU: **NVIDIA**, **Intel** (the Intel GPU built into many processors, or an Intel Arc card) or **Mac** (an Apple chip, in the Mac you sit at or one you reach over SSH). All have the same eight steps with the same names, so you can follow any one. The NVIDIA tab runs on this Windows PC (**Local**), or on a Linux machine with an NVIDIA GPU (**SSH** or a rented **RunPod** pod); the Linux steps are numbered L1 to L8. **Compare** sets the NVIDIA and Intel tabs side by side when you have measured both. You need only one GPU to learn the module.

## S1. Make the module folder

Everything in this module goes in one folder, `module-0`. This makes it (nothing happens if it is already there) and goes into it:

```powershell
$Module = if ((Split-Path $PWD -Leaf) -eq "module-0") { "$PWD" } else { "$PWD\module-0" }
New-Item -ItemType Directory -Force -Path $Module | Out-Null
Set-Location $Module
```

You do this part once. The NVIDIA and Intel tabs both start from this folder.

## S2. Get the model

A model is one large file. You can choose a smaller or larger Qwen2.5 on Get set up, and the steps then use that one. This module is written for Qwen2.5-7B-Instruct in the GGUF format, compressed ("quantized") to Q4_K_M: 4.7 GB (Windows reports it as 4.36 GB, because it counts in units of 1024), small enough for an 8 GB GPU, and published under the Apache 2.0 license. The command below skips the download when the file is already here and complete. If an earlier download stopped half way, it continues where it stopped:

```powershell
$Model = "$PWD\Qwen2.5-7B-Instruct-Q4_K_M.gguf"
if ((Test-Path $Model) -and ((Get-Item $Model).Length -gt 4.3GB)) { "The model is already here: nothing to download." }
else { curl.exe -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o $Model "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf" }
```

Check its size:

```powershell
"{0:N2} GB" -f ((Get-Item $Model).Length / 1GB)
```

Both GPUs read this same file, which is what makes a comparison between them fair.

## 1. Meet your GPU

Open PowerShell and ask the driver what it knows:

```powershell
nvidia-smi
```

Read three things in the table: the GPU's name, the driver version and the memory figures. The header also shows a CUDA version (`CUDA Version` on older drivers, `CUDA UMD Version` on newer ones). It is the newest CUDA version this driver can work with. It does not mean CUDA is installed.

Now ask for just the facts you need, as a small table:

```powershell
nvidia-smi --query-gpu=name,driver_version,memory.total,memory.used --format=csv
```

This is the stack you will touch on an NVIDIA GPU. When something fails, it is almost always one layer:

```text
your question
      |
llama.cpp         reads the model file and does the arithmetic
      |
CUDA              NVIDIA's library for running that arithmetic on a GPU
      |
NVIDIA driver     the software that talks to the hardware
      |
your NVIDIA GPU   does the work in parallel
```

## 2. Choose and get the right llama.cpp build

First go to the module folder (Common step S1 made it; this makes it again if it is missing):

```powershell
$Module = if ((Split-Path $PWD -Leaf) -eq "module-0") { "$PWD" } else { "$PWD\module-0" }
New-Item -ItemType Directory -Force -Path $Module | Out-Null
Set-Location $Module
```

`llama.cpp` is published as ready-made Windows builds. For NVIDIA there are two, named after the CUDA version they were built with. A build only runs if your driver supports at least that CUDA version, which is exactly the number you saw in step 1. Read it with a command:

```powershell
$Cuda = (nvidia-smi | Select-String 'CUDA (UMD )?Version: ([0-9.]+)').Matches[0].Groups[2].Value
"Your driver supports CUDA up to $Cuda"
```

| Build | Needs a driver that supports |
|---|---|
| `cuda-12.4` | CUDA 12.4 or newer |
| `cuda-13.5` | CUDA 13.5 or newer |

Pick the newest build your number allows. If you are not sure, `cuda-12.4` runs on every driver that supports 12.4 or newer. This module uses it. It comes as two zip files: the program, and the CUDA runtime libraries it needs next to it. Download both and unpack them into one folder (about 760 MB):

```powershell
$Release = "https://github.com/ggml-org/llama.cpp/releases/download/b12858"
foreach ($Zip in "llama-b12858-bin-win-cuda-12.4-x64.zip", "cudart-llama-bin-win-cuda-12.4-x64.zip") {
    curl.exe -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o $Zip "$Release/$Zip"
    Expand-Archive -Path $Zip -DestinationPath "$Module\llama-cuda" -Force
}
Get-ChildItem "$Module\llama-cuda\llama-cli.exe"
```

## 3. Check that llama.cpp sees your GPU

First prove the program starts:

```powershell
.\llama-cuda\llama-cli.exe --version
```

Then ask which devices it can use:

```powershell
.\llama-cuda\llama-cli.exe --list-devices
```

You should see a line that starts with `CUDA0:` followed by your GPU's name and its memory. If no `CUDA0` line appears, `llama.cpp` cannot use your GPU yet: the cause is below it, in the driver, not in the model.

## 4. Get a model

The model download is Common step S2, done once for either GPU. Here you only point at the file and check that it is there:

```powershell
$Model = "$PWD\Qwen2.5-7B-Instruct-Q4_K_M.gguf"
if (Test-Path $Model) { "{0:N2} GB" -f ((Get-Item $Model).Length / 1GB) } else { "The model is not here yet: do Common step S2 first." }
```

## 5. Run it once

Ask the model one question. `-ngl 99` puts all of its layers on the GPU, `-st` makes it answer once and stop, and `-n 120` limits the answer's length:

```powershell
.\llama-cuda\llama-cli.exe -m $Model -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?"
```

Look at the end of the output for the two speeds that `llama.cpp` prints: how fast it read your question (the prompt) and how fast it wrote the answer (generation). Now run the same question again while sampling the GPU, to see that the GPU really did the work:

```powershell
$Watch = Start-Job { nvidia-smi "--query-gpu=utilization.gpu,memory.used" "--format=csv,noheader,nounits" -l 1 }
.\llama-cuda\llama-cli.exe -m $Model -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?" | Out-Null
Start-Sleep -Seconds 1
$Rows = Receive-Job $Watch | Where-Object { $_ -match '^\d+, *\d+$' } | ForEach-Object { $F = $_ -split ','; [pscustomobject]@{ Load = [int]$F[0]; Memory = [int]$F[1] } }
Stop-Job $Watch; Remove-Job $Watch
"Peak GPU load: $(($Rows | Measure-Object Load -Maximum).Maximum) %, peak GPU memory: $(($Rows | Measure-Object Memory -Maximum).Maximum) MiB"
```

Finally, run the same question on the processor alone (`-ngl 0` keeps every layer off the GPU) and compare the two speeds:

```powershell
.\llama-cuda\llama-cli.exe -m $Model -ngl 0 -st -n 120 -p "In two sentences, what does a GPU do?"
```

## 6. Measure its speed

`llama-bench` runs two fixed tests so results can be compared between computers and settings: `pp512` reads a 512-token prompt, and `tg128` writes 128 tokens. Both report tokens per second. The first command runs them (twice, averaged) and saves the data to a file:

```powershell
cmd /c ".\llama-cuda\llama-bench.exe -m `"$Model`" -ngl 99 -p 512 -n 128 -r 2 -o json 2>nul" | Set-Content results-nvidia-cuda.json -Encoding utf8
```

Show the two numbers from the saved file:

```powershell
(Get-Content results-nvidia-cuda.json -Raw | ConvertFrom-Json) | Select-Object @{ n = 'test'; e = { if ($_.n_gen) { "tg$($_.n_gen)" } else { "pp$($_.n_prompt)" } } }, @{ n = 'tokens_per_second'; e = { [math]::Round($_.avg_ts, 1) } } | Format-Table -AutoSize
```

## 7. Serve it to other programs

`llama-server` loads the model once and answers HTTP requests, using the same chat API format that many tools understand. Start it (it keeps running until you stop it, and listens on this computer only):

```powershell
.\llama-cuda\llama-server.exe -m $Model -ngl 99 -c 8192 --host 127.0.0.1 --port 8080
```

When it says it is ready, check its health from a second PowerShell window:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8080/health"
```

Then send it a chat request, the same way any program would:

```powershell
$Body = @{ model = "local"; messages = @(@{ role = "user"; content = "Say hello in five words." }); max_tokens = 40 } | ConvertTo-Json -Depth 5
(Invoke-RestMethod -Uri "http://127.0.0.1:8080/v1/chat/completions" -Method Post -ContentType "application/json" -Body $Body).choices[0].message.content
```

## 8. Stop the server

`llama-server` keeps the model in your GPU's memory for as long as it runs. When you are done, stop it: press the red **Stop it** button below (it can only be pressed while the server runs), or the red bar at the top of the page. Then check that the memory came back:

```powershell
nvidia-smi --query-gpu=memory.used --format=csv
```

## What you learned

- how to read the GPU, driver and CUDA number, and how that number decides which `llama.cpp` build runs
- how to check that `llama.cpp` sees your GPU
- how to run a model, read its two speeds and confirm the GPU is doing the work
- how to benchmark with `pp512` and `tg128` and keep the result in a file
- how to serve a model over HTTP and call it like a hosted API
- how to stop the server again and confirm the GPU's memory is free

## I1. Meet your Intel GPU

Many laptops have two GPUs: a strong one from NVIDIA and a small one built into the Intel processor. Some PCs have only an Intel GPU, built in or an Intel Arc card. A built-in one has no memory of its own: it borrows from the computer's main memory. List every graphics adapter Windows knows about:

```powershell
Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion | Format-Table -AutoSize
```

You should see an Intel adapter (for example `Intel(R) UHD Graphics` or `Intel(R) Arc`). `nvidia-smi` only knows NVIDIA GPUs, so for Intel this Windows command is the starting point. If there is no Intel line, this computer has no Intel GPU and the Intel steps cannot run here. Now keep just the Intel adapter, with its driver date:

```powershell
Get-CimInstance Win32_VideoController | Where-Object Name -match 'Intel' | Select-Object Name, DriverVersion, DriverDate | Format-List
```

This is the stack you will touch on an Intel GPU. It has the same shape as the NVIDIA one, with Vulkan in place of CUDA:

```text
your question
      |
llama.cpp         reads the model file and does the arithmetic
      |
Vulkan            a standard graphics interface for running that arithmetic on a GPU
      |
Intel driver      the software that talks to the hardware
      |
your Intel GPU    does the work in parallel
```

## I2. Choose and get the right llama.cpp build

First go to the module folder (Common step S1 made it; this makes it again if it is missing):

```powershell
$Module = if ((Split-Path $PWD -Leaf) -eq "module-0") { "$PWD" } else { "$PWD\module-0" }
New-Item -ItemType Directory -Force -Path $Module | Out-Null
Set-Location $Module
```

The NVIDIA tab chose a CUDA build to match the NVIDIA driver. CUDA is NVIDIA's own and cannot drive an Intel GPU. `llama.cpp` offers other builds for Intel: **SYCL** and **OpenVINO** (Intel's own paths, which need extra Intel software installed) and **Vulkan**, a standard graphics interface that Intel, NVIDIA and AMD drivers all support. Vulkan needs nothing extra, so it is the one used here. The only requirement is that the graphics driver provides Vulkan, which you can check with a command:

```powershell
$Vulkan = "$env:windir\System32\vulkan-1.dll"
"Vulkan is available on this PC: $(Test-Path $Vulkan)"
```

The build is one zip file (about 40 MB). It goes into its own folder, `llama-vulkan`, inside `module-0`:

```powershell
$Release = "https://github.com/ggml-org/llama.cpp/releases/download/b12858"
$Zip = "llama-b12858-bin-win-vulkan-x64.zip"
curl.exe -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o $Zip "$Release/$Zip"
Expand-Archive -Path $Zip -DestinationPath "$Module\llama-vulkan" -Force
Get-ChildItem "$Module\llama-vulkan\llama-cli.exe"
```

## I3. Check that llama.cpp sees your Intel GPU

Ask the program for its version, then for the GPUs it can use:

```powershell
.\llama-vulkan\llama-cli.exe --version
```

```powershell
$Devices = cmd /c ".\llama-vulkan\llama-bench.exe --list-devices 2>&1" | Out-String
($Devices -split "`n") | Where-Object { $_ -match '^\s+Vulkan\d+:' }
$IntelDev = [regex]::Match($Devices, '(Vulkan\d+): Intel').Groups[1].Value
"The Intel GPU is $IntelDev"
```

Each GPU gets a name such as `Vulkan0`, with the memory it can offer. Which number the Intel GPU gets differs from computer to computer, so the last two lines find it by name and keep it in `$IntelDev` for the steps that follow. (`cmd /c` joins the program's two output streams so PowerShell does not mistake its log lines for errors.) If no Intel line appears, `llama.cpp` cannot use your Intel GPU yet: the cause is below it, in the graphics driver, not in the model.

## I4. Get a model

The model download is Common step S2, done once for either GPU. Here you only point at the file and check that it is there:

```powershell
$Model = "$PWD\Qwen2.5-7B-Instruct-Q4_K_M.gguf"
if (Test-Path $Model) { "{0:N2} GB" -f ((Get-Item $Model).Length / 1GB) } else { "The model is not here yet: do Common step S2 first." }
```

## I5. Run it once

The same question as step 5, with `-dev` pinning the work to the Intel GPU:

```powershell
.\llama-vulkan\llama-cli.exe -m $Model -dev $IntelDev -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?"
```

Read the two speeds at the end. Now prove the Intel GPU did the work. Step 5 did this by sampling the load; for Intel, the program's own start-up log says which device it used and how many layers it moved there:

```powershell
$Log = cmd /c ".\llama-vulkan\llama-cli.exe -m `"$Model`" -dev $IntelDev -ngl 99 -st -n 8 -p hi -v 2>&1" | Out-String
($Log -split "`n") | Where-Object { $_ -match 'using device|offloaded' } | Select-Object -First 2
```

Finally, run the same question on the processor alone (`-ngl 0` keeps every layer off the GPU) and compare the two speeds. **Intel-specific lesson:** a GPU is not automatically faster than the processor. A small built-in GPU (for example UHD graphics) can be slower than a modern processor, while a stronger one (for example an Arc card) usually wins. Your two numbers tell you which case you are in:

```powershell
.\llama-vulkan\llama-cli.exe -m $Model -ngl 0 -st -n 120 -p "In two sentences, what does a GPU do?"
```

## I6. Measure its speed

The same two tests as step 6 (`pp512` reads a prompt, `tg128` writes tokens). The first command runs them (twice, averaged) and saves the data to a file, so the comparison can read it later:

```powershell
cmd /c ".\llama-vulkan\llama-bench.exe -m `"$Model`" -dev $IntelDev -ngl 99 -p 512 -n 128 -r 2 -o json 2>nul" | Set-Content results-intel.json -Encoding utf8
```

Show the two numbers from the saved file:

```powershell
(Get-Content results-intel.json -Raw | ConvertFrom-Json) | Select-Object @{ n = 'test'; e = { if ($_.n_gen) { "tg$($_.n_gen)" } else { "pp$($_.n_prompt)" } } }, @{ n = 'tokens_per_second'; e = { [math]::Round($_.avg_ts, 1) } } | Format-Table -AutoSize
```

Keep these two numbers. The Compare tab sets them beside the NVIDIA GPU's.

## I7. Serve it to other programs

`llama-server` works the same way on the Intel GPU. It uses port 8081 so that it can run next to the NVIDIA server from step 7 (port 8080) without clashing. Start it (it keeps running until you stop it, and listens on this computer only):

```powershell
.\llama-vulkan\llama-server.exe -m $Model -dev $IntelDev -ngl 99 -c 8192 --host 127.0.0.1 --port 8081
```

When it says it is ready, check its health from a second PowerShell window:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8081/health"
```

Then send it a chat request, the same way any program would:

```powershell
$Body = @{ model = "local"; messages = @(@{ role = "user"; content = "Say hello in five words." }); max_tokens = 40 } | ConvertTo-Json -Depth 5
(Invoke-RestMethod -Uri "http://127.0.0.1:8081/v1/chat/completions" -Method Post -ContentType "application/json" -Body $Body).choices[0].message.content
```

## I8. Stop the server

The server keeps the model loaded for as long as it runs. When you are done, stop it: press the red **Stop it** button below (it can only be pressed while the server runs), or the red bar at the top of the page. Then check that no server is left (the check waits two seconds for the program to finish closing):

```powershell
Start-Sleep -Seconds 2
if (Get-Process -Name llama-server -ErrorAction Ignore) { "A llama-server is still running." } else { "No llama-server is running: the memory is free." }
```

## What you learned

- how to list the graphics adapters Windows has, and why a built-in GPU shares main memory
- how to choose and get the Vulkan build, which runs on Intel and NVIDIA alike
- how to check that `llama.cpp` sees the Intel GPU and pick it by name with `-dev`
- how to run a model on the Intel GPU, read its two speeds and confirm the GPU did the work
- how to benchmark with `pp512` and `tg128` and keep the result in a file
- how to serve the model over HTTP on its own port and stop the server again

## M1. Meet your Mac GPU

A Mac with an Apple chip (M1 or later) has its GPU on the same chip as the processor. There is nothing to install: ask macOS what it has.

```bash
system_profiler SPDisplaysDataType
```

Read the chip's name, the number of GPU cores and the Metal line. The GPU has no memory of its own: it shares the computer's memory with the processor. See how much there is:

```bash
echo "$(sysctl -n machdep.cpu.brand_string), $(( $(sysctl -n hw.memsize) / 1073741824 )) GB unified memory"
```

This is the stack you will touch on a Mac. It has the same shape as on a PC, with Metal in place of CUDA or Vulkan:

```text
your question
      |
llama.cpp         reads the model file and does the arithmetic
      |
Metal             Apple's library for running that arithmetic on a GPU
      |
macOS driver      part of macOS: nothing to install or update by itself
      |
your Apple GPU    does the work in parallel
```

## M2. Choose and get the right llama.cpp build

On the Mac, everything goes in one folder, `local-ai-learning/lab/module-0` in your home folder. This makes it (nothing happens if it is already there):

```bash
mkdir -p "$HOME/local-ai-learning/lab/module-0"
cd "$HOME/local-ai-learning/lab/module-0"
pwd
```

There is one build for Apple chips, with Metal inside it, so there is no choice to make. It is a small compressed file. Download it and unpack it into its own folder, `llama-metal`:

```bash
ZIP=llama-b12858-bin-macos-arm64.tar.gz
curl -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o "$ZIP" "https://github.com/ggml-org/llama.cpp/releases/download/b12858/$ZIP"
mkdir -p llama-metal && tar -xzf "$ZIP" -C llama-metal --strip-components=1
ls llama-metal/llama-cli
```

## M3. Check that llama.cpp sees your Mac GPU

First prove the program starts:

```bash
./llama-metal/llama-cli --version
```

Then ask which devices it can use:

```bash
./llama-metal/llama-cli --list-devices
```

You should see a line that starts with `MTL0:` followed by your chip's name. That is the GPU, reached through Metal.

## M4. Get a model

The Mac needs its own copy of the model: Qwen2.5-7B-Instruct, Q4_K_M, the same file the PC tabs use. It is 4.7 GB, so check the free space first (the `Avail` column should show at least 6):

```bash
df -h "$HOME"
```

This downloads it, skips the download when the file is already complete, and continues one that stopped half way:

```bash
MODEL="$HOME/local-ai-learning/lab/module-0/Qwen2.5-7B-Instruct-Q4_K_M.gguf"
if [ -f "$MODEL" ] && [ "$(stat -f%z "$MODEL")" -gt 4600000000 ]; then echo "The model is already here: nothing to download."
else curl -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o "$MODEL" "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf"; fi
ls -lh "$MODEL"
```

## M5. Run it once

Ask the model one question. `-ngl 99` puts all of its layers on the GPU, `-st` makes it answer once and stop, and `-n 120` limits the answer's length:

```bash
./llama-metal/llama-cli -m "$MODEL" -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?"
```

Read the two speeds at the end: how fast it read your question and how fast it wrote the answer. Now run it again while asking macOS once a second how busy the GPU is:

```bash
( while true; do ioreg -r -d 1 -c IOAccelerator | grep -o '"Device Utilization %"=[0-9]*' | cut -d= -f2; sleep 1; done ) > gpu-load.txt &
WATCH=$!
./llama-metal/llama-cli -m "$MODEL" -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?" > /dev/null 2>&1
kill $WATCH
echo "Peak GPU load: $(sort -n gpu-load.txt | tail -1) %"
```

Finally, run the same question on the processor alone (`-ngl 0 -dev none` keeps the work off the GPU) and compare the two speeds:

```bash
./llama-metal/llama-cli -m "$MODEL" -ngl 0 -dev none -st -n 120 -p "In two sentences, what does a GPU do?"
```

## M6. Measure its speed

The same two tests as on a PC: `pp512` reads a 512-token prompt and `tg128` writes 128 tokens, each twice and averaged. The first command saves the data to a file:

```bash
./llama-metal/llama-bench -m "$MODEL" -ngl 99 -p 512 -n 128 -r 2 -o jsonl 2>/dev/null > results-mac-metal.jsonl
wc -l results-mac-metal.jsonl
```

Show the two numbers from the saved file, in tokens per second:

```bash
sed -E 's/.*"n_prompt": *([0-9]+).*"n_gen": *([0-9]+).*"avg_ts": *([0-9.]+).*/\1 \2 \3/' results-mac-metal.jsonl | awk '{ printf "%s  %.1f\n", ($2 > 0 ? "tg" $2 : "pp" $1), $3 }'
```

## M7. Serve it to other programs

`llama-server` loads the model once and answers HTTP requests. Start it (it keeps running until you stop it, and listens on the Mac itself only):

```bash
./llama-metal/llama-server -m "$MODEL" -ngl 99 -c 8192 --host 127.0.0.1 --port 8080
```

When it says it is ready, check its health from a second Terminal window on the Mac:

```bash
curl -s http://127.0.0.1:8080/health; echo
```

Then send it a chat request, the same way any program would:

```bash
curl -s http://127.0.0.1:8080/v1/chat/completions -H "Content-Type: application/json" -d '{"model":"local","messages":[{"role":"user","content":"Say hello in five words."}],"max_tokens":40}'; echo
```

The answer comes back as JSON: the model's words are in `content`.

## M8. Stop the server

The server keeps the model in the shared memory for as long as it runs. When you are done, stop it: press the red **Stop it** button below, or the red bar at the top of the page. Then check that no server is left:

```bash
sleep 2
if pgrep -x llama-server > /dev/null; then echo "A llama-server is still running."; else echo "No llama-server is running: the memory is free."; fi
```

To give the disk space back later, delete the folder `local-ai-learning` in your home folder on the Mac.

## What you learned

- how to read a Mac's chip, GPU cores and unified memory
- that one llama.cpp build serves every Apple chip, through Metal
- how to check that `llama.cpp` sees the Mac GPU as `MTL0`
- how to run a model, read its two speeds and confirm the GPU is doing the work
- how to benchmark with `pp512` and `tg128` and keep the result in a file
- how to serve a model over HTTP and stop the server again

## L1. Meet your NVIDIA GPU on Linux

These steps run on a Linux machine with an NVIDIA GPU: this computer, one you reach over SSH, or a rented RunPod pod. The driver is already there if the GPU works at all. Ask it what it sees:

```bash
nvidia-smi
```

Read the GPU's name, its memory and, in the header, the CUDA version the driver supports. The same facts in one line:

```bash
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv
```

This is the stack you will touch. It is the same as on Windows, only the operating system differs:

```text
your question
      |
llama.cpp         reads the model file and does the arithmetic
      |
CUDA runtime      NVIDIA's libraries for running that arithmetic on a GPU
      |
NVIDIA driver     installed on the Linux machine
      |
your NVIDIA GPU   does the work in parallel
```

## L2. Choose and get the right llama.cpp build

Everything goes in one folder, `local-ai-learning/lab/module-0` in the home folder of that machine. This makes it (nothing happens if it is already there):

```bash
mkdir -p "$HOME/local-ai-learning/lab/module-0"
cd "$HOME/local-ai-learning/lab/module-0"
pwd
```

The Linux CUDA builds come for CUDA 12.8 and 13.5. Pick one your driver supports: this module uses `cuda-12.8`, which runs on every driver that supports 12.8 or newer. It comes as two compressed files, the program and the CUDA runtime libraries it needs next to it. Download both and unpack them into one folder (about 800 MB). It needs Ubuntu 24.04 or newer:

```bash
for FILE in llama-b12858-bin-ubuntu-cuda-12.8-x64.tar.gz cudart-llama-b12858-bin-ubuntu-cuda-12.8-x64.tar.gz; do
  [ -f "$FILE.done" ] || { curl -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o "$FILE" "https://github.com/ggml-org/llama.cpp/releases/download/b12858/$FILE" && mkdir -p llama-cuda && tar -xzf "$FILE" -C llama-cuda --strip-components=1 && touch "$FILE.done" && rm "$FILE"; }
done
ls llama-cuda/llama-cli llama-cuda/libcudart.so.12
```

## L3. Check that llama.cpp sees your GPU

First prove the program starts:

```bash
./llama-cuda/llama-cli --version
```

Then ask which devices it can use:

```bash
./llama-cuda/llama-cli --list-devices
```

You should see a line that starts with `CUDA0:` followed by your GPU's name.

## L4. Get a model

That machine needs its own copy of the model: Qwen2.5-7B-Instruct, Q4_K_M, the same file the Windows steps use. It is 4.7 GB, so check the free space first (the `Avail` column should show at least 6):

```bash
df -h "$HOME"
```

This downloads it, skips the download when the file is already complete, and continues one that stopped half way:

```bash
MODEL="$HOME/local-ai-learning/lab/module-0/Qwen2.5-7B-Instruct-Q4_K_M.gguf"
if [ -f "$MODEL" ] && [ "$(stat -c%s "$MODEL")" -gt 4600000000 ]; then echo "The model is already here: nothing to download."
else curl -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o "$MODEL" "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf"; fi
ls -lh "$MODEL"
```

## L5. Run it once

Ask the model one question. `-ngl 99` puts all of its layers on the GPU, `-st` makes it answer once and stop, and `-n 120` limits the answer's length:

```bash
./llama-cuda/llama-cli -m "$MODEL" -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?"
```

Read the two speeds at the end. Now run it again while asking the driver once a second how busy the GPU is:

```bash
nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits -l 1 > gpu-load.txt &
WATCH=$!
./llama-cuda/llama-cli -m "$MODEL" -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?" > /dev/null 2>&1
kill $WATCH
echo "Peak GPU load: $(sort -n gpu-load.txt | tail -1) %"
```

Finally, run the same question on the processor alone (`-ngl 0 -dev none` keeps the work off the GPU) and compare the two speeds:

```bash
./llama-cuda/llama-cli -m "$MODEL" -ngl 0 -dev none -st -n 120 -p "In two sentences, what does a GPU do?"
```

## L6. Measure its speed

The same two tests as everywhere in this module: `pp512` reads a 512-token prompt and `tg128` writes 128 tokens, each twice and averaged. The first command saves the data to a file:

```bash
./llama-cuda/llama-bench -m "$MODEL" -ngl 99 -p 512 -n 128 -r 2 -o jsonl 2>/dev/null > results-nvidia-linux.jsonl
wc -l results-nvidia-linux.jsonl
```

Show the two numbers from the saved file, in tokens per second:

```bash
sed -E 's/.*"n_prompt": *([0-9]+).*"n_gen": *([0-9]+).*"avg_ts": *([0-9.]+).*/\1 \2 \3/' results-nvidia-linux.jsonl | awk '{ printf "%s  %.1f\n", ($2 > 0 ? "tg" $2 : "pp" $1), $3 }'
```

## L7. Serve it to other programs

`llama-server` loads the model once and answers HTTP requests. Start it (it keeps running until you stop it, and listens on that machine only):

```bash
./llama-cuda/llama-server -m "$MODEL" -ngl 99 -c 8192 --host 127.0.0.1 --port 8080
```

When it says it is ready, check its health from a second terminal on that machine:

```bash
curl -s http://127.0.0.1:8080/health; echo
```

Then send it a chat request, the same way any program would:

```bash
curl -s http://127.0.0.1:8080/v1/chat/completions -H "Content-Type: application/json" -d '{"model":"local","messages":[{"role":"user","content":"Say hello in five words."}],"max_tokens":40}'; echo
```

The answer comes back as JSON: the model's words are in `content`.

## L8. Stop the server

The server keeps the model in the GPU's memory for as long as it runs. When you are done, stop it: press the red **Stop it** button below, or the red bar at the top of the page. Then check that no server is left:

```bash
sleep 2
if pgrep -x llama-server > /dev/null; then echo "A llama-server is still running."; else echo "No llama-server is running: the GPU memory is free."; fi
```

On a rented pod, also remove the pod when you have finished: it costs money for as long as it exists, running a server or not. To give disk space back on your own machine, delete the folder `local-ai-learning` in its home folder.

## What you learned

- how to read an NVIDIA GPU's name, memory and CUDA version on Linux
- how to choose the llama.cpp build that matches the driver
- how to check that `llama.cpp` sees the GPU as `CUDA0`
- how to run a model, read its two speeds and confirm the GPU is doing the work
- how to benchmark with `pp512` and `tg128` and keep the result in a file
- how to serve a model over HTTP and stop the server again

## A1. Meet your AMD GPU

These steps run on a Linux computer with an AMD GPU: this one, or one you reach over SSH. The driver is part of Linux itself, so there is nothing to install for it. Ask what the computer has:

```bash
lspci | grep -Ei 'vga|3d|display'
```

A GPU built into the processor has little memory of its own and borrows the computer's. See both:

```bash
grep MemTotal /proc/meminfo
for c in /sys/class/drm/card*/device; do
  if [ "$(cat $c/vendor 2>/dev/null)" = 0x1002 ]; then
    echo "GPU's own memory: $(( $(cat $c/mem_info_vram_total) / 1048576 )) MB, can borrow: $(( $(cat $c/mem_info_gtt_total) / 1048576 )) MB"
  fi
done
```

This is the stack you will touch. It has the same shape as with an NVIDIA GPU, with Vulkan in place of CUDA:

```text
your question
      |
llama.cpp         reads the model file and does the arithmetic
      |
Vulkan            a graphics library that can also run that arithmetic
      |
amdgpu driver     part of Linux
      |
your AMD GPU      does the work in parallel
```

## A2. Choose and get the right llama.cpp build

Everything goes in one folder, `local-ai-learning/lab/module-0` in the home folder of that computer. This makes it (nothing happens if it is already there):

```bash
mkdir -p "$HOME/local-ai-learning/lab/module-0"
cd "$HOME/local-ai-learning/lab/module-0"
pwd
```

AMD has its own library for this, ROCm, which covers only some of its GPUs. This module uses the Vulkan build instead, which works on any recent AMD GPU, built in or not. It is a small compressed file. Download it and unpack it into its own folder, `llama-vulkan`:

```bash
FILE=llama-b12858-bin-ubuntu-vulkan-x64.tar.gz
[ -f "$FILE.done" ] || { curl -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o "$FILE" "https://github.com/ggml-org/llama.cpp/releases/download/b12858/$FILE" && mkdir -p llama-vulkan && tar -xzf "$FILE" -C llama-vulkan --strip-components=1 && touch "$FILE.done" && rm "$FILE"; }
ls llama-vulkan/llama-cli
```

## A3. Check that llama.cpp sees your AMD GPU

First prove the program starts:

```bash
./llama-vulkan/llama-cli --version
```

Then ask which devices it can use:

```bash
./llama-vulkan/llama-cli --list-devices
```

You should see a line that starts with `Vulkan0:` and names your AMD GPU. A computer may have more than one GPU, so pick the AMD one by name and keep it in `DEV`:

```bash
DEV=$(./llama-vulkan/llama-cli --list-devices 2>&1 | grep -E 'Vulkan[0-9]+:.*(AMD|Radeon)' | head -1 | grep -oE 'Vulkan[0-9]+')
echo "The AMD GPU is $DEV"
```

## A4. Get a model

That computer needs its own copy of the model: Qwen2.5-7B-Instruct, Q4_K_M. It is 4.7 GB, so check the free space first (the `Avail` column should show at least 6):

```bash
df -h "$HOME"
```

This downloads it, skips the download when the file is already complete, and continues one that stopped half way:

```bash
MODEL="$HOME/local-ai-learning/lab/module-0/Qwen2.5-7B-Instruct-Q4_K_M.gguf"
if [ -f "$MODEL" ] && [ "$(stat -c%s "$MODEL")" -gt 4600000000 ]; then echo "The model is already here: nothing to download."
else curl -L --fail --retry 3 --retry-all-errors -C - --progress-bar -o "$MODEL" "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf"; fi
ls -lh "$MODEL"
```

## A5. Run it once

Ask the model one question. `-dev "$DEV"` names the GPU, `-ngl 99` puts all of the model's layers on it, `-st` makes it answer once and stop, and `-n 120` limits the answer's length:

```bash
./llama-vulkan/llama-cli -m "$MODEL" -dev "$DEV" -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?"
```

Read the two speeds at the end. Now run it again while asking the driver once a second how busy the GPU is:

```bash
( while true; do cat $(grep -l 0x1002 /sys/class/drm/card*/device/vendor | head -1 | xargs dirname)/gpu_busy_percent; sleep 1; done ) > gpu-load.txt &
WATCH=$!
./llama-vulkan/llama-cli -m "$MODEL" -dev "$DEV" -ngl 99 -st -n 120 -p "In two sentences, what does a GPU do?" > /dev/null 2>&1
kill $WATCH
echo "Peak GPU load: $(sort -n gpu-load.txt | tail -1) %"
```

Finally, run the same question on the processor alone (`-ngl 0 -dev none` keeps the work off the GPU) and compare the two speeds. With a small built-in GPU, the processor may well win:

```bash
./llama-vulkan/llama-cli -m "$MODEL" -ngl 0 -dev none -st -n 120 -p "In two sentences, what does a GPU do?"
```

## A6. Measure its speed

The same two tests as everywhere in this module: `pp512` reads a 512-token prompt and `tg128` writes 128 tokens, each twice and averaged. The first command saves the data to a file:

```bash
./llama-vulkan/llama-bench -m "$MODEL" -dev "$DEV" -ngl 99 -p 512 -n 128 -r 2 -o jsonl 2>/dev/null > results-amd-vulkan.jsonl
wc -l results-amd-vulkan.jsonl
```

Show the two numbers from the saved file, in tokens per second:

```bash
sed -E 's/.*"n_prompt": *([0-9]+).*"n_gen": *([0-9]+).*"avg_ts": *([0-9.]+).*/\1 \2 \3/' results-amd-vulkan.jsonl | awk '{ printf "%s  %.1f\n", ($2 > 0 ? "tg" $2 : "pp" $1), $3 }'
```

## A7. Serve it to other programs

`llama-server` loads the model once and answers HTTP requests. Start it (it keeps running until you stop it, and listens on that computer only):

```bash
./llama-vulkan/llama-server -m "$MODEL" -dev "$DEV" -ngl 99 -c 8192 --host 127.0.0.1 --port 8080
```

When it says it is ready, check its health from a second terminal on that computer:

```bash
curl -s http://127.0.0.1:8080/health; echo
```

Then send it a chat request, the same way any program would:

```bash
curl -s http://127.0.0.1:8080/v1/chat/completions -H "Content-Type: application/json" -d '{"model":"local","messages":[{"role":"user","content":"Say hello in five words."}],"max_tokens":40}'; echo
```

The answer comes back as JSON: the model's words are in `content`.

## A8. Stop the server

The server keeps the model in memory for as long as it runs. When you are done, stop it: press the red **Stop it** button below, or the red bar at the top of the page. Then check that no server is left:

```bash
sleep 2
if pgrep -x llama-server > /dev/null; then echo "A llama-server is still running."; else echo "No llama-server is running: the memory is free."; fi
```

To give the disk space back later, delete the folder `local-ai-learning` in your home folder there.

## What you learned

- how to read an AMD GPU's name and memory on Linux
- that the Vulkan build runs on an AMD GPU without ROCm
- how to check that `llama.cpp` sees the GPU and pick it by name with `-dev`
- how to run a model, read its two speeds and see how busy the GPU is
- how to benchmark with `pp512` and `tg128` and keep the result in a file
- how to serve a model over HTTP and stop the server again

## C1. Measure the NVIDIA GPU the same way

A comparison is only fair when everything except the GPU is the same: the same model, the same prompt size, the same number of tokens, the same number of repeats. Run exactly the Intel settings on the NVIDIA GPU twice: once with CUDA (NVIDIA's own back end) and once with Vulkan (the one the Intel GPU used):

```powershell
$Devices = cmd /c ".\llama-vulkan\llama-bench.exe --list-devices 2>&1" | Out-String
$NvDev = [regex]::Match($Devices, '(Vulkan\d+): NVIDIA').Groups[1].Value
cmd /c ".\llama-cuda\llama-bench.exe -m `"$Model`" -ngl 99 -p 512 -n 128 -r 2 -o json 2>nul" | Set-Content results-nvidia-cuda.json -Encoding utf8
cmd /c ".\llama-vulkan\llama-bench.exe -m `"$Model`" -dev $NvDev -ngl 99 -p 512 -n 128 -r 2 -o json 2>nul" | Set-Content results-nvidia-vulkan.json -Encoding utf8
Get-ChildItem results-*.json | Select-Object Name, Length
```

Three result files should now exist: one for Intel and two for NVIDIA.

## C2. Put the three results side by side

```powershell
$Rows = foreach ($F in 'results-intel.json', 'results-nvidia-vulkan.json', 'results-nvidia-cuda.json') {
    $R = Get-Content $F -Raw | ConvertFrom-Json
    $Pp = ($R | Where-Object { $_.n_prompt -gt 0 -and -not $_.n_gen }).avg_ts
    $Tg = ($R | Where-Object { $_.n_gen -gt 0 }).avg_ts
    [pscustomobject]@{ Result = $F -replace '^results-|\.json$', ''; Backend = $R[0].backends; ReadPrompt = [math]::Round($Pp, 1); WriteTokens = [math]::Round($Tg, 1) }
}
$Base = ($Rows | Where-Object { $_.Result -eq 'intel' }).WriteTokens
$Rows | Select-Object *, @{ n = 'WriteVsIntel'; e = { '{0:N1}x' -f ($_.WriteTokens / $Base) } } | Format-Table -AutoSize
```

`ReadPrompt` is `pp512` and `WriteTokens` is `tg128`, both in tokens per second. `WriteVsIntel` says how many times faster each row writes than the Intel GPU does.

## What you compared

- why a fair comparison keeps everything but the GPU the same
- that reading a prompt is where a big GPU pulls far ahead, because it can do many tokens at once
- that writing tokens is limited by memory speed, which is why the gap is smaller than for reading
- that the same GPU can differ a little between back ends (CUDA and Vulkan on NVIDIA), and that the GPU matters much more than the back end
