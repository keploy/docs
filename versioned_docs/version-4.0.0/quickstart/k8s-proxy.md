---
id: k8s-proxy
title: Kubernetes Live Record and Replay
sidebar_label: "Live record and replay"
description: Deploy a sample app to a local kind cluster, connect it to Keploy with the CLI or Helm, then record live traffic as tests with no code changes.
tags:
  - K8s
  - Microservices
keywords:
  - Kubernetes
  - Record Replay
  - API Test generator
  - Auto Testcase generation
  - keploy k8s setup
  - keploy k8s connect
---

import HowTo from '@site/src/components/HowTo';
import ProductTier from '@site/src/components/ProductTier';

<HowTo
name="Kubernetes live record and replay with the Keploy proxy"
description="Deploy a sample app to a local kind cluster, connect the cluster to Keploy with keploy k8s connect or the dashboard Helm command, then record live Kubernetes traffic as tests."
totalTime="PT15M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Docker", "kind", "kubectl", "Helm", "Keploy CLI", "git"]}
visible={false}
steps={[
{
name: "Install prerequisites and clone the sample app",
text: "Install Docker, kind, kubectl, Helm and the Keploy CLI, then clone the ecommerce sample app and check out the k8s branch (git checkout k8s).",
},
{
name: "Create a kind cluster and deploy the app",
text: "Create a cluster with kind create cluster --name ecommerce, build and load the four service images, apply the manifests with kubectl apply -f k8s/, and port-forward the API gateway.",
},
{
name: "Connect the cluster to Keploy",
text: "Run keploy k8s connect (DaemonSet mode by default), or run the Helm command from Clusters > Connect New Cluster in the Keploy dashboard (Sidecar mode by default).",
},
{
name: "Record live traffic",
text: "Start a recording for the apigateway deployment from the dashboard or with keploy k8s record start --app default.apigateway --confirm, send requests, then stop the recording.",
},
{
name: "Generate more tests with AI",
text: "Use \"Use AI for Tests\" in the dashboard to add tests from the recorded traffic, then review the accepted, buggy and rejected test suites.",
},
]}
/>

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

This quickstart deploys an e-commerce sample app to a local kind cluster, connects the cluster to Keploy, and records the app's live traffic as tests and mocks. The same steps work on any Kubernetes cluster. For what the proxy is and how it works, see the [K8s Proxy overview](/docs/quickstart/k8s-proxy-overview/).

## Before you start

- **Docker**, **kind**, **kubectl** and **Helm**
- The **Keploy CLI**, if you want to connect and record from the terminal ([install it](/docs/server/install/))
- A Keploy Enterprise account at [app.keploy.io](https://app.keploy.io)
- Several GB of free memory for Docker: the sample runs four services, three MySQL databases and LocalStack

Check the tools:

```bash
docker --version
kind --version
kubectl version --client
helm version
keploy --version
```

## Deploy the sample app

If you already have a cluster with your own app, skip to [Pick a capture mode](#pick-a-capture-mode).

1. Clone the sample app and switch to the Kubernetes branch, which holds the manifests in `k8s/`:

   ```bash
   git clone https://github.com/keploy/ecommerce_sample_app.git
   cd ecommerce_sample_app
   git checkout k8s
   ```

2. Create a kind cluster named `ecommerce`:

   ```bash
   kind create cluster --name ecommerce
   ```

3. Build the four service images:

   ```bash
   docker build -t user-service:latest ./user_service
   docker build -t product-service:latest ./product_service
   docker build -t order-service:latest ./order_service
   docker build -t apigateway:latest ./apigateway
   ```

4. Load the images into kind. The manifests use `imagePullPolicy: Never`, so the cluster cannot pull them:

   ```bash
   kind load docker-image user-service:latest --name ecommerce
   kind load docker-image product-service:latest --name ecommerce
   kind load docker-image order-service:latest --name ecommerce
   kind load docker-image apigateway:latest --name ecommerce
   ```

   :::note
   kind pulls `mysql:8.0` and `localstack/localstack:3.3` on its own. Load them with `kind load docker-image` too if you want the pods to start faster.
   :::

5. Deploy the app and wait until every pod is `Running`:

   ```bash
   kubectl apply -f k8s/
   kubectl get pods
   ```

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/k8s_pods.png" alt="kubectl get pods output with the sample app's services, MySQL and LocalStack pods Running" width="100%" style={{ borderRadius: '5px' }}/>

6. Forward the API gateway port. The app is then at `http://localhost:8083`:

   ```bash
   kubectl port-forward service/apigateway 8083:8083
   ```

## Pick a capture mode

The Keploy proxy captures traffic in one of two modes. Both use the same dashboard and CLI commands.

|                                 | **DaemonSet mode**                                                                                                        | **Sidecar mode**                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Default for                     | `keploy k8s connect`                                                                                                      | The Helm chart (`daemonset.enabled=false`), so the dashboard Helm command       |
| How traffic is captured         | One `k8s-proxy-daemonset` agent pod per node captures traffic with eBPF. No sidecar.                                      | An admission webhook injects a Keploy agent container into the pods you record. |
| What happens on Start Recording | The proxy writes a labelled session ConfigMap in the `keploy` namespace. The node agents pick it up and capture the pods. | The proxy restarts the recorded pods with the agent injected.                   |
| Changes to your pod spec        | None                                                                                                                      | An agent container is added to recorded pods                                    |
| Pods restart at recording start | Yes, once per recording                                                                                                   | Yes, on every recording start                                                   |
| Node kernel                     | Linux 5.10 or later on x86-64, 6.4 or later on arm64                                                                      | Linux 5.10 or later. Low-latency mode needs 6.4 or later on arm64.              |
| Pick it when                    | You want no sidecar and no pod spec changes                                                                               | Your cluster refuses privileged node agents                                     |

To switch an installed cluster, run `keploy k8s connect --mode sidecar` (or `--mode daemonset`) with `--confirm`.

## Connect the cluster to Keploy

Use the CLI or the dashboard. Both install the `k8s-proxy` chart into the `keploy` namespace.

### Option 1: Connect from the CLI

1. Sign in. `keploy k8s login` works from any device: it shows a page and a code, then you run `keploy k8s login --finish`.

   ```bash
   keploy login
   ```

2. Connect the cluster. For a local kind cluster, add `--local`: the CLI tells you what to install or create first.

   ```bash
   keploy k8s connect --context kind-ecommerce --name ecommerce
   ```

   This installs the proxy in DaemonSet mode and waits for the first heartbeat (up to 5 minutes, `--timeout`). Add `--mode sidecar` for Sidecar mode.

`keploy k8s setup` runs the whole flow in one command: it connects the cluster and records a service. Pass `--app default.apigateway` if you already know the service. It is also the command to hand a coding agent.

### Option 2: Connect from the dashboard with Helm

1. In [app.keploy.io](https://app.keploy.io), open **Clusters** and click **Connect New Cluster**.
2. Enter a cluster name, such as `ecommerce`, and choose how Keploy reaches the cluster.
3. Copy the **Installation Command** and run it. It holds your cluster's access key, so do not share it. It looks like this:

   ```bash
   helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version <CHART_VERSION> \
     --namespace keploy --create-namespace \
     --set keploy.accessKey="<YOUR_ACCESS_KEY>" \
     --set keploy.clusterName="ecommerce" \
     --set keploy.ingressUrl="<INGRESS_URL>"
   ```

   To print the current chart version, run `helm show chart oci://docker.io/keploy/k8s-proxy-chart | grep '^version:'`.

4. For DaemonSet mode, add `--set daemonset.enabled=true` to the command. The `keploy` namespace must allow privileged pods (see [Set up](/docs/developer/setup/)). For all settings you can change, run `keploy k8s values`.

## Check the installation

```bash
kubectl get pods -n keploy
```

With the default `selfHosted=false`, you see one `k8s-proxy-*` pod. In DaemonSet mode you also see one `k8s-proxy-daemonset-*` pod per node. A self-hosted install (`selfHosted=true`) also runs MongoDB and object storage pods in the cluster.

If you set an ingress URL that points at your machine, forward the proxy port:

```bash
kubectl port-forward -n keploy svc/k8s-proxy 8080:8080
```

To see where the cluster and a service are and what to do next, run:

```bash
keploy k8s status --app default.apigateway
```

## Record live traffic

1. Open the cluster in the dashboard. Keploy lists the deployments it can record (`keploy k8s apps` prints the same list).

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_list_pods.png" alt="Cluster page in the Keploy dashboard listing the sample app's deployments" width="100%" style={{ borderRadius: '5px' }}/>

2. Click **Start Recording** on the `apigateway` deployment. The pods restart once with capture on.

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_start_recording.png" alt="Start Recording button on the apigateway deployment" width="100%" style={{ borderRadius: '5px' }}/>

   From the CLI:

   ```bash
   keploy k8s record start --app default.apigateway --confirm
   ```

3. Send requests to `http://localhost:8083`. Keploy shows the captured calls as they arrive (`keploy k8s record status --app default.apigateway` from the CLI).

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_live_capturing.png" alt="Dashboard waiting for live traffic on the apigateway deployment" width="100%" style={{ borderRadius: '5px' }}/>

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_record_live_traffic.png" alt="Captured requests listed in the dashboard during a recording" width="100%" style={{ borderRadius: '5px' }}/>

4. Click **Stop Recording**, or run `keploy k8s record stop --app default.apigateway`. Keploy then auto-replays the captured tests. Open the recordings page to see what was captured.

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_recordings_total.png" alt="Recordings page with the captured test cases" width="100%" style={{ borderRadius: '5px' }}/>

For where auto-replay runs and how to configure it, see [Replay environments](/docs/running-keploy/k8s-proxy-daemonset-architecture/).

## Generate more tests with AI

1. On a recording, click **Use AI for Tests**. Check the generation settings and start the run. Keploy uses the recorded traffic as input for new test cases.

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_recording_dashboard.png" alt="Recording page with the Use AI for Tests button" width="100%" style={{ borderRadius: '5px' }}/>

2. When generation finishes, review the test suites, grouped as accepted, buggy and rejected.

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_k8s_reports.png" alt="Generated test suites grouped as accepted, buggy and rejected" width="100%" style={{ borderRadius: '5px' }}/>

## Clean up

```bash
helm uninstall k8s-proxy -n keploy
kind delete cluster --name ecommerce
```

## Next steps

- [Developer Workflow with Keploy Proxy](/docs/quickstart/k8s-proxy-developer-workflow/): branch, replay and gate PRs.
- [Developer + LLM Workflow with Keploy Proxy](/docs/quickstart/k8s-proxy-llm-workflow/): the same flow driven by a coding agent.
- [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/): the two capture modes in depth.
- [Replay environments](/docs/running-keploy/k8s-proxy-daemonset-architecture/): where auto-replay runs.
- [E-commerce Microservices](/docs/quickstart/samples-microservices/): a multi-service app to record.
