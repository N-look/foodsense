# FoodSense - Setup Instructions

> **Prerequisites:** You’ll need [Node.js](https://nodejs.org/en/) and [npm](https://www.npmjs.com/) installed on your system before continuing.

To get started, clone the repository and navigate into the project directory: `git clone https://github.com/ronit567/FoodSense.git` then `cd FoodSense`.

Install all dependencies by running `npm install` in the project root.

Start the development server using `npm run dev`. After a few seconds, the app should be accessible at [http://localhost:5173](http://localhost:5173) (default Vite React dev server port).

If you want to build the project for production, run `npm run build`. This will compile the React app and prepare it for deployment.

### Troubleshooting

- If the server does not start, make sure Node.js and npm are installed correctly.  
- If the dev server port is in use, change the port in your environment or stop the other process.  
- If modules are missing, run `npm install` again.
