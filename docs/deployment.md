# Deployment

## Before others can open it
- [ ] HTTPS in front of the server
- [ ] Sign-in in front of the server, with `auth.header` set. **Without it, everyone who can reach the address can use your AI budget.** Behind a proxy without `auth.header`, all people also share one daily limit
- [ ] Only the proxy can reach the server. Otherwise anyone can write the user header themselves
- [ ] The privacy and security teams agree to the AI supplier. What people type to the coach goes there
- [ ] A spending limit at the supplier
- [ ] Sample data is off, or everyone knows that the reports are examples
- [ ] People know that their progress stays in their browser until the database is connected

## Choose a way
| Way | Good for |
|---|---|
| A. Your own computer | Trying it, a demo |
| B. One Linux server | A pilot |
| C. Docker | A pilot, or a company platform for containers |
| D. Kubernetes | When the company already runs it |
| E. Static files only | The site without AI |

### A. Your own computer
```
cp config/learn.properties.example config/learn.properties     # set llm.provider and llm.model
export OPENAI_API_KEY=...                                      # or the key of your supplier
mvn -f server package
java -jar server/target/learn-server.jar config/learn.properties
```
Open http://localhost:8080.

### B. One Linux server
```
sudo useradd --system --home /opt/learn --shell /usr/sbin/nologin learn
sudo mkdir -p /opt/learn /etc/learn
sudo cp server/target/learn-server.jar /opt/learn/
sudo cp -r web /opt/learn/
sudo cp config/learn.properties.example /etc/learn/learn.properties     # edit: supplier, model, auth.header
echo 'OPENAI_API_KEY=...' | sudo tee /etc/learn/keys.env > /dev/null && sudo chmod 600 /etc/learn/keys.env
sudo cp deploy/learn.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now learn
curl http://127.0.0.1:8080/api/health
```
Then put `deploy/nginx.conf` in front. It has HTTPS and a simple sign-in with a user file, which is enough for a pilot.

### C. Docker
```
cp .env.example .env          # set the supplier, model and key
docker compose -f deploy/compose.yaml --env-file .env up --build -d
curl http://127.0.0.1:8080/api/health
```
The container is open only to its own machine. Put a proxy in front as in B. With Ollama on the same machine, also set `OLLAMA_BASE_URL=http://host.docker.internal:11434/v1`. On Linux, add `extra_hosts: ["host.docker.internal:host-gateway"]` to the compose file.

### D. Kubernetes
```
docker build -f deploy/Dockerfile -t registry.example.com/learn:0.1.0 . && docker push registry.example.com/learn:0.1.0
kubectl create secret generic learn-keys --from-literal=OPENAI_API_KEY=...
kubectl apply -f deploy/kubernetes.yaml
```
Change the image and the settings in the file first. Add your own ingress with HTTPS and sign-in, and a network policy that lets only the ingress in. Keep one copy (`replicas: 1`) until the daily limit is in the database.

### E. Static files only
Copy `web/` to any web server. The AI parts hide themselves.

## Check after each release
1. `/api/health` answers `{"ok":true}`
2. `/api/ai/health` shows the right supplier and model
3. Administration, AI models, Send a test
4. Review a change: a full round with the example
5. Open it on a phone

## Update and go back
Keep the last jar and `web/` folder, or the last image tag. To update, replace both together and restart. To go back, put the old ones back and restart. There is no database, so nothing else changes. People keep their progress, because it is in their browser. It belongs to the address of the site, so **changing the address loses it**.

## Watch it
- The log has one line for each AI question. Count results other than `ok`, and slow answers
- Cost is at the supplier. Compare it with the number of lines in the log
- `/api/health` for uptime

## What was tested
Java build and server, all settings for the five supplier kinds against stand-ins, and the site in a browser at two sizes. **Not run yet:** the Docker image, compose, Kubernetes, nginx and systemd files, the Maven build and the CI workflow, because the machine where this was written had no access to them. Expect a small correction there, and change this line when they have run.
