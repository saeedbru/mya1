# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://45.84.156.110:3000](http://45.84.156.110:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)

---

## A1 Custom Features

### Settings Page (Role & Visibility Management)

Path: `/settings` (only visible to Admin users in the top navigation).

Features:

- Change user roles (`Admin`, `owner`, `seller`, `producer`, `client`, `user`).
- Adjust per-entity visibility for Projects, Activities, Materials, Tools.
  - `public`: Visible to everyone.
  - `private`: Only visible to Creator/Owner and Admin users.
  - `hidden`: Only visible to Admin and entity stakeholders (not shown in public listings).

New (Permissions Preview):

- Each content row in visibility tab now shows which users can Edit / Delete (aggregated from admins + involved emails + role logic).

UI Enhancements (2025-10-02):

- Collapsible (accordion-style) panels per collection (Projects / Activities / Materials / Tools) with aggregated counts.
- Inline visibility distribution badges (public / private / hidden) shown in panel header.
- Search filter applies inside expanded panels only (collapsed panels display a summary).

### ACL (Explicit Access Control Lists)

You can now explicitly add/remove user emails allowed to Edit/Delete an entity.

Backend Endpoint:

- `PATCH /:collection/:id/acl` body: `{ "edit": ["user1@example.com"], "delete": ["user2@example.com"] }`

Rules:

- Admin or owner/creator can modify ACL.
- ACL emails are merged with derived permissions (role + involvement).
- Removing an email from ACL immediately revokes explicit permission (unless still covered by role/ownership).

UI:

- In Settings > Content Visibility each entity shows a Manage ACL panel.
- Add email for Edit / Delete separately, remove via chip (??).
- Panels can be collapsed to improve performance when there are many entities; collapsed state shows total + per-visibility counts.

Backend Endpoints Added:

- `PATCH /users/:id/role` (Admin only)
- `PATCH /:collection/:id/visibility` where collection ??? `projects|activitys|materials|tools`.

Visibility Filtering:

- ????????????????? ?????????? ???????? ?????? hidden ???? ???????? ?????????????? ???????? ?????????? ?????????????????.
- Admin ???? creatorEmail/ownerEmail ?????????? ???????????????.

Role-Based UI Helpers:

- Utility: `src/utils/rolePermissions.js` ???????? ??????????????????? ????????????????????? CRUD.

Next Ideas:

- ?????????? ???????? ??????????????? ???????? ???????? endpoints ????????.
- ?????????? ?????????????? ?????????? ????????????? (auditing).
- ???????????? pagination ???? Settings ?????????? ???????? ?????? ?????????????????????.
